import unittest
from marathon_ml.nn import (Adam, Center, Conv2D, Dense, GlobalAvgPool, L2Normalize,
                            MaxPool2D, ProxyLoss, ReLU, SpatialPool)
import numpy as np


class Gradients(unittest.TestCase):
    def setUp(self):
        self.rng = np.random.default_rng(317)

    def gradient(self, x, actual, objective):
        h = 1e-5
        numeric = np.empty_like(x)
        for i in np.ndindex(x.shape):
            old = x[i]
            x[i] = old + h
            plus = objective()
            x[i] = old - h
            minus = objective()
            x[i] = old
            numeric[i] = (plus-minus)/(2*h)
        rel = np.abs(numeric-actual)/np.maximum(1e-8, np.abs(numeric)+np.abs(actual))
        self.assertLess(float(rel.max()), 1e-4)

    def check(self, layer, shape):
        x = self.rng.normal(size=shape)
        if isinstance(layer, Dense):
            layer.w = layer.w.astype(float)
            layer.b = layer.b.astype(float)
        g = self.rng.normal(size=layer.forward(x).shape)
        dx = layer.backward(g)

        def objective():
            return np.sum(layer.forward(x)*g)

        self.gradient(x, dx, objective)
        if isinstance(layer, Dense):
            self.gradient(layer.w, layer.dw, objective)
            self.gradient(layer.b, layer.db, objective)

    def test_conv(self):
        for stride in (1, 2):
            self.check(Conv2D(2, 3, self.rng, stride), (2, 4, 5, 2))

    def test_dense(self):
        self.check(Dense(4, 3, self.rng), (3, 4))

    def test_relu(self):
        self.check(ReLU(), (2, 4, 5, 2))

    def test_maxpool(self):
        self.check(MaxPool2D(), (2, 4, 6, 2))

    def test_global(self):
        self.check(GlobalAvgPool(), (2, 4, 6, 2))

    def test_spatial(self):
        self.check(SpatialPool(), (2, 4, 6, 2))

    def test_center(self):
        self.check(Center(), (2, 7))

    def test_l2(self):
        self.check(L2Normalize(), (3, 7))

    def test_proxy(self):
        loss = ProxyLoss(self.rng.normal(size=(4, 5)), scale=2)
        x = self.rng.normal(size=(3, 5))

        def objective():
            return loss.forward(x, [1, 2, 1], np.array([1., .8, .3]))

        objective()
        self.gradient(x, loss.backward(), objective)
        self.gradient(loss.w, loss.dw, objective)

    def test_adam(self):
        layer = Dense(4, 3, self.rng)
        old = layer.w.copy()
        layer.dw, layer.db = np.ones_like(layer.w), -np.ones_like(layer.b)
        opt = Adam(.01)
        opt.step([layer])
        np.testing.assert_allclose(layer.w, old-.01, atol=1e-7)
        np.testing.assert_allclose(layer.b, .01, atol=1e-7)
