"""NHWC layers. Training caches belong to a single network instance."""
import numpy as np


class Dense:
    def __init__(self, inputs, outputs, rng):
        self.w = rng.normal(0, (2/inputs)**.5, (inputs, outputs)).astype("f")
        self.b = np.zeros(outputs, "f")

    def forward(self, x):
        self.x = x
        return x @ self.w + self.b

    def backward(self, g):
        self.dw = self.x.T @ g
        self.db = g.sum(0)
        return g @ self.w.T


class Conv2D(Dense):
    def __init__(self, inputs, outputs, rng, stride=1):
        super().__init__(9*inputs, outputs, rng)
        self.w = self.w.reshape(3, 3, inputs, outputs)
        self.stride = stride

    def forward(self, x):
        n, h, w, c = self.shape = x.shape
        s = self.stride
        top, left = (1 if h%s or s == 1 else 0), (1 if w%s or s == 1 else 0)
        self.pad = top, left
        padded = np.pad(x, ((0, 0), (top, 1), (left, 1), (0, 0)))
        windows = np.lib.stride_tricks.sliding_window_view(padded, (3, 3), (1, 2))
        blocks = windows[:, ::s, ::s].transpose(0, 1, 2, 4, 5, 3)
        self.cols = np.ascontiguousarray(blocks).reshape(-1, 9*c)
        out = self.cols @ self.w.reshape(9*c, -1)
        out += self.b
        return out.reshape(*blocks.shape[:3], -1)

    def backward(self, g, need_input=True):
        n, h, w, c = self.shape
        flat = g.reshape(-1, len(self.b))
        self.dw = (self.cols.T @ flat).reshape(self.w.shape)
        self.db = flat.sum(0)
        if not need_input:
            return
        top, left = self.pad
        s = self.stride
        dx = np.zeros((n, h+top+1, w+left+1, c), g.dtype)
        parts = (flat @ self.w.reshape(9*c, -1).T).reshape(*g.shape[:3], 3, 3, c)
        for a in range(3):
            for b in range(3):
                dx[:, a:a+s*g.shape[1]:s, b:b+s*g.shape[2]:s] += parts[:, :, :, a, b]
        return dx[:, top:top+h, left:left+w]


class ReLU:
    def forward(self, x):
        self.mask = x > 0
        return np.maximum(x, 0)

    def backward(self, g):
        return g * self.mask


class MaxPool2D:
    def forward(self, x):
        n, h, w, c = self.shape = x.shape
        a, b, d, e = (x[:, i::2, j::2] for i in range(2) for j in range(2))
        ab, de = np.maximum(a, b), np.maximum(d, e)
        self.switches = ab >= de, a >= b, d >= e
        return np.maximum(ab, de)

    def backward(self, g):
        dx = np.empty(self.shape, dtype=g.dtype)
        top, a, d = self.switches
        for i, (row, left) in enumerate(((top, a), (~top, d))):
            dx[:, i::2, ::2] = g * (row & left)
            dx[:, i::2, 1::2] = g * (row & ~left)
        return dx


class GlobalAvgPool:
    def forward(self, x):
        self.shape = x.shape
        return x.mean((1, 2))

    def backward(self, g):
        return np.broadcast_to(g[:, None, None] / (self.shape[1]*self.shape[2]), self.shape)


class SpatialPool(GlobalAvgPool):
    """Retain position for the small implant symbols alongside GAP."""
    def forward(self, x):
        return np.concatenate([x.reshape(len(x), -1), super().forward(x)], axis=1)

    def backward(self, g):
        c = self.shape[-1]
        return g[:, :-c].reshape(self.shape) + super().backward(g[:, -c:])


class L2Normalize:
    def forward(self, x):
        self.norm = np.sqrt((x*x).sum(-1, keepdims=True) + 1e-12)
        self.y = x / self.norm
        return self.y

    def backward(self, g):
        return (g - self.y * (g*self.y).sum(-1, keepdims=True)) / self.norm


class Center:
    def forward(self, x):
        return x - x.mean(-1, keepdims=True)

    backward = forward


class ProxyLoss:
    def __init__(self, proxies, scale=24., margin=.10):
        self.w = proxies
        self.unit = L2Normalize()
        self.scale, self.margin = scale, margin

    def forward(self, x, labels, weights):
        self.x = x
        self.p = self.unit.forward(self.w)
        logits = x @ self.p.T
        target = (np.arange(len(labels)), labels)
        logits[target] -= self.margin
        logits *= self.scale
        logits -= logits.max(1, keepdims=True)
        probs = np.exp(logits)
        totals = probs.sum(1, keepdims=True)
        loss = weights @ (np.log(totals[:, 0]) - logits[target]) / len(x)
        probs /= totals
        probs[target] -= 1
        self.delta = probs * (self.scale / len(x) * weights[:, None])
        return loss

    def backward(self):
        self.dw = self.unit.backward(self.delta.T @ self.x)
        return self.delta @ self.p


class Adam:
    def __init__(self, lr):
        self.lr, self.t, self.state = lr, 0, {}

    def step(self, layers):
        self.t += 1
        for layer in layers:
            for attr in ("w", "b"):
                if not hasattr(layer, attr):
                    continue
                p, g = getattr(layer, attr), getattr(layer, "d"+attr)
                if id(p) not in self.state:
                    self.state[id(p)] = np.zeros_like(p), np.zeros_like(p)
                m, v = self.state[id(p)]
                m *= .9
                m += .1*g
                v *= .999
                v += .001*g*g
                p -= (self.lr/(1-.9**self.t))*m/(np.sqrt(v/(1-.999**self.t))+1e-8)


class Network:
    def __init__(self, seed=17):
        rng = np.random.default_rng(seed)
        self.layers = []
        for inputs, outputs in ((1, 16), (16, 32), (32, 64)):
            self.layers.extend([Conv2D(inputs, outputs, rng, 2 if inputs == 1 else 1),
                                ReLU(), MaxPool2D()])
        self.layers.extend([SpatialPool(), Dense(17*64, 64, rng), Center(), L2Normalize()])

    def params(self):
        for layer in self.layers:
            if isinstance(layer, Dense):
                yield layer.w
                yield layer.b

    def save(self, path):
        with open(path, "wb") as stream:
            for p in self.params():
                stream.write(p.astype("<f4", copy=False).tobytes())

    @classmethod
    def load(cls, path):
        net = cls()
        with open(path, "rb") as stream:
            for p in net.params():
                p[:] = np.frombuffer(stream.read(p.nbytes), "<f4").reshape(p.shape)
        return net

    def forward(self, gray):
        x = np.asarray(gray, dtype="f")[:, :, :, None] / 255
        for layer in self.layers:
            x = layer.forward(x)
        return x

    def embed(self, gray):
        return np.concatenate([self.forward(gray[i:i+32]) for i in range(0, len(gray), 32)])

    def backward(self, g):
        for layer in reversed(self.layers[1:]):
            g = layer.backward(g)
        self.layers[0].backward(g, need_input=False)
