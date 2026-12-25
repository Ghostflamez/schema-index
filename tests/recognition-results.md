# v1.7 军械库逐格实测

运行 `node tests/recognition-report.mjs` 可重现。使用原图与当前图标库，模拟标题 OCR，未加载学习模板。编号在每张图内从 0 开始，按行从左到右。分数和领先差均保留三位小数，判定使用未舍入的值。缺少对应稀有度时列出最相似的种类，需手选。

第一张瞄准镜区有两行，首行 8 格，次行 6 格。PRD 记为 13 格，本表保留全部 14 格。第三张最后一格也有免费标记。

## ref/QQ_2026-12-25_15-16-10.png

39 格，高置信度 20 格。

|格|区块|左上角 x,y|稀有度|Top 1|对应 id|分数|领先差|置信度|
|--:|:--|:--|:--|:--|:--|--:|--:|:--|
|0|武器瞄准镜模组|25,80|卓越|Darksight Optic|weapon_mod-darksight-optic-superior|0.964|0.413|高|
|1|武器瞄准镜模组|185,80|免费 · 强化|Vigilant Lens|weapon_mod-vigilant-lens-enhanced|0.895|0.380|高|
|2|武器瞄准镜模组|345,80|免费 · 强化|Clear-Eyed Lens|weapon_mod-clear-eyed-lens-enhanced|0.800|0.307|低|
|3|武器瞄准镜模组|505,80|卓越|Clear-Eyed Lens|weapon_mod-clear-eyed-lens-superior|0.812|0.359|低|
|4|武器瞄准镜模组|665,80|卓越|Optic 1.4X II|待选|0.973|0.130|低|
|5|武器瞄准镜模组|825,80|豪华|Rangefinder Optic|weapon_mod-rangefinder-optic-deluxe|0.939|0.283|高|
|6|武器瞄准镜模组|985,80|卓越|Rangefinder Optic|weapon_mod-rangefinder-optic-superior|0.941|0.294|高|
|7|武器瞄准镜模组|1145,80|强化|Cold-Vigilance Scope|weapon_mod-cold-vigilance-scope-enhanced|0.962|0.222|低|
|8|武器瞄准镜模组|25,240|豪华|Rangefinder Lens|weapon_mod-rangefinder-lens-deluxe|0.803|0.225|低|
|9|武器瞄准镜模组|185,240|卓越|Rangefinder Lens|weapon_mod-rangefinder-lens-superior|0.804|0.227|低|
|10|武器瞄准镜模组|345,240|豪华|Far Reach Optic|weapon_mod-far-reach-optic-deluxe|0.600|0.103|低|
|11|武器瞄准镜模组|505,240|免费 · 强化|Mid-Sight Optic|weapon_mod-mid-sight-optic-enhanced|0.922|0.503|高|
|12|武器瞄准镜模组|665,240|卓越|Mid-Sight Optic|weapon_mod-mid-sight-optic-superior|0.926|0.490|高|
|13|武器瞄准镜模组|825,240|豪华|Accu-Sight Optic|weapon_mod-accu-sight-optic-deluxe|0.948|0.245|低|
|14|武器发电机模组|25,560|免费 · 强化|Turbo Generator|weapon_mod-turbo-generator-enhanced|0.959|0.406|高|
|15|武器发电机模组|185,560|豪华|Turbo Generator|weapon_mod-turbo-generator-deluxe|0.964|0.433|高|
|16|武器发电机模组|345,560|卓越|Turbo Generator|weapon_mod-turbo-generator-superior|0.965|0.434|高|
|17|武器发电机模组|505,560|豪华|Tuned Generator|weapon_mod-tuned-generator-deluxe|0.976|0.409|高|
|18|武器发电机模组|665,560|免费 · 强化|Turbo Generator|weapon_mod-turbo-generator-enhanced|0.715|0.152|低|
|19|武器发电机模组|825,560|卓越|Turbo Generator|weapon_mod-turbo-generator-superior|0.666|0.099|低|
|20|武器弹匣模组|25,880|强化|Mega Belt|weapon_mod-mega-belt-enhanced|0.887|0.309|高|
|21|武器弹匣模组|185,880|豪华|Mega Belt|weapon_mod-mega-belt-deluxe|0.868|0.298|高|
|22|武器弹匣模组|345,880|卓越|BFM|weapon_mod-bfm-superior|0.600|0.268|低|
|23|武器弹匣模组|505,880|强化|Turbo Chamber|weapon_mod-turbo-chamber-enhanced|0.889|0.202|低|
|24|武器弹匣模组|665,880|卓越|Turbo Chamber|weapon_mod-turbo-chamber-superior|0.920|0.274|高|
|25|武器弹匣模组|825,880|豪华|Cloudfeather Chamber|weapon_mod-cloudfeather-chamber-deluxe|0.925|0.210|低|
|26|武器弹匣模组|985,880|免费 · 强化|Cloudfeather Belt|weapon_mod-cloudfeather-belt-enhanced|0.700|0.100|低|
|27|武器弹匣模组|1145,880|免费 · 强化|Mega Drive|weapon_mod-mega-drive-enhanced|0.966|0.265|高|
|28|武器弹匣模组|25,1040|卓越|Turbo Drive|weapon_mod-turbo-drive-superior|0.965|0.287|高|
|29|武器弹匣模组|185,1040|豪华|Steady Mag|weapon_mod-steady-mag-deluxe|0.852|0.362|高|
|30|武器弹匣模组|345,1040|卓越|Steady Mag|weapon_mod-steady-mag-superior|0.940|0.456|高|
|31|武器弹匣模组|505,1040|免费 · 强化|Hi-Speed Mag|weapon_mod-hi-speed-mag-enhanced|0.516|0.069|低|
|32|武器弹匣模组|665,1040|免费 · 强化|Hi-Cap Cylinder|weapon_mod-hi-cap-cylinder-enhanced|0.857|0.271|高|
|33|武器弹匣模组|825,1040|卓越|Feather Mag|weapon_mod-feather-mag-superior|0.929|0.117|低|
|34|武器弹匣模组|985,1040|豪华|Mega Belt|weapon_mod-mega-belt-deluxe|0.559|0.008|低|
|35|武器弹匣模组|1145,1040|卓越|Mega Belt|weapon_mod-mega-belt-superior|0.556|0.009|低|
|36|武器弹匣模组|25,1200|豪华|Drum Mag|weapon_mod-drum-mag-deluxe|0.906|0.442|高|
|37|武器弹匣模组|185,1200|卓越|Drum Mag|weapon_mod-drum-mag-superior|0.905|0.441|高|
|38|武器弹匣模组|345,1200|卓越|Reloader Mag|weapon_mod-reloader-mag-superior|0.940|0.099|低|

## ref/QQ_2026-12-25_15-16-40.png

25 格，高置信度 4 格。

|格|区块|左上角 x,y|稀有度|Top 1|对应 id|分数|领先差|置信度|
|--:|:--|:--|:--|:--|:--|--:|--:|:--|
|0|武器枪口模组|33,87|强化|Weighted Barrel|weapon_mod-weighted-barrel-enhanced|0.850|0.206|低|
|1|武器枪口模组|193,87|卓越|Ironhold Barrel|weapon_mod-ironhold-barrel-superior|0.776|0.128|低|
|2|武器枪口模组|353,87|免费 · 强化|Ironhold Choke|weapon_mod-ironhold-choke-enhanced|0.696|0.019|低|
|3|武器枪口模组|513,87|卓越|Pinpoint Barrel|weapon_mod-pinpoint-barrel-superior|0.746|0.038|低|
|4|武器枪口模组|673,87|豪华|Stabilizing Barrel|weapon_mod-stabilizing-barrel-deluxe|0.608|0.015|低|
|5|武器枪口模组|833,87|豪华|Suppression Dampener|weapon_mod-suppression-dampener-deluxe|0.911|0.485|高|
|6|武器枪口模组|993,87|强化|Hipshot Dampener|weapon_mod-hipshot-dampener-enhanced|0.678|0.021|低|
|7|武器枪口模组|1153,87|强化|Pinpoint Barrel|weapon_mod-pinpoint-barrel-enhanced|0.850|0.205|低|
|8|武器枪口模组|33,247|豪华|Precision Choke|weapon_mod-precision-choke-deluxe|0.939|0.175|低|
|9|武器前握把模组|33,567|豪华|Vigilant Grip|weapon_mod-vigilant-grip-deluxe|0.713|0.369|低|
|10|武器前握把模组|193,567|卓越|Vigilant Grip|weapon_mod-vigilant-grip-superior|0.702|0.361|低|
|11|武器前握把模组|353,567|卓越|Guarded Grip|weapon_mod-guarded-grip-superior|0.841|0.300|低|
|12|武器前握把模组|513,567|豪华|Hipshot Grip|weapon_mod-hipshot-grip-deluxe|0.603|0.052|低|
|13|武器前握把模组|673,567|卓越|Hipshot Grip|weapon_mod-hipshot-grip-superior|0.547|0.066|低|
|14|专用武器模组|33,887|豪华|Foundation Shield|weapon_mod-foundation-shield-deluxe|0.951|0.296|高|
|15|专用武器模组|193,887|强化|Balanced Shield|weapon_mod-balanced-shield-enhanced|0.570|0.177|低|
|16|专用武器模组|353,887|卓越|Balanced Shield|weapon_mod-balanced-shield-superior|0.652|0.103|低|
|17|专用武器模组|513,887|免费 · 豪华|Foundation Shield|weapon_mod-foundation-shield-deluxe|0.950|0.297|高|
|18|专用武器模组|673,887|卓越|Foundation Shield|weapon_mod-foundation-shield-superior|0.951|0.301|高|
|19|专用武器模组|833,887|强化|Versatile Stock|weapon_mod-versatile-stock-enhanced|0.722|0.274|低|
|20|专用武器模组|993,887|豪华|Cantilever Stock|weapon_mod-cantilever-stock-deluxe|0.499|0.011|低|
|21|专用武器模组|1153,887|卓越|Cantilever Stock|weapon_mod-cantilever-stock-superior|0.498|0.005|低|
|22|专用武器模组|33,1047|卓越|Cantilever Stock|weapon_mod-cantilever-stock-superior|0.498|0.007|低|
|23|专用武器模组|193,1047|免费 · 强化|Lockout Muzzle Brake|待选|0.662|0.166|低|
|24|专用武器模组|353,1047|卓越|Lockout Muzzle Brake|待选|0.779|0.088|低|

## ref/QQ_2026-12-25_15-16-50.png

25 格，高置信度 18 格。

|格|区块|左上角 x,y|稀有度|Top 1|对应 id|分数|领先差|置信度|
|--:|:--|:--|:--|:--|:--|--:|--:|:--|
|0|腿部植入物|29,93|免费 · 豪华|Thermal Sinks|implant-leg-thermal-sinks-deluxe|0.775|0.221|低|
|1|腿部植入物|349,93|强化|Duck and Cover|implant-leg-duck-and-cover-enhanced|0.825|0.298|低|
|2|腿部植入物|669,93|豪华|Duck and Cover|implant-leg-duck-and-cover-deluxe|0.825|0.297|低|
|3|腿部植入物|989,93|豪华|Overdrive|implant-leg-overdrive-deluxe|0.981|0.443|高|
|4|腿部植入物|29,253|卓越|Overdrive|implant-leg-overdrive-superior|0.981|0.443|高|
|5|腿部植入物|349,253|尊享|The First Law|implant-leg-the-first-law-prestige|0.970|0.411|高|
|6|腿部植入物|669,253|强化|Parting Gift|implant-leg-parting-gift-enhanced|0.980|0.405|高|
|7|腿部植入物|989,253|豪华|Parting Gift|implant-leg-parting-gift-deluxe|0.980|0.404|高|
|8|腿部植入物|29,413|卓越|Parting Gift|implant-leg-parting-gift-superior|0.979|0.405|高|
|9|腿部植入物|349,413|免费 · 强化|Explosive and Melee Resistance|implant-leg-explosive-and-melee-resistance-enhanced|0.967|0.142|低|
|10|腿部植入物|669,413|卓越|Explosive and Melee Resistance|implant-leg-explosive-and-melee-resistance-superior|0.967|0.143|低|
|11|腿部植入物|989,413|免费 · 强化|Second Wind|implant-leg-second-wind-enhanced|0.985|0.480|高|
|12|腿部植入物|29,573|豪华|Second Wind|implant-leg-second-wind-deluxe|0.985|0.481|高|
|13|腿部植入物|349,573|卓越|Second Wind|implant-leg-second-wind-superior|0.985|0.481|高|
|14|腿部植入物|669,573|豪华|Lucky Looter|implant-leg-lucky-looter-deluxe|0.968|0.448|高|
|15|腿部植入物|989,573|强化|Balancing Act|implant-leg-balancing-act-enhanced|0.964|0.356|高|
|16|腿部植入物|29,733|免费 · 豪华|Balancing Act|implant-leg-balancing-act-deluxe|0.964|0.356|高|
|17|腿部植入物|349,733|卓越|Balancing Act|implant-leg-balancing-act-superior|0.964|0.357|高|
|18|腿部植入物|669,733|免费 · 豪华|Frenzy Matrix|implant-leg-frenzy-matrix-deluxe|0.955|0.414|高|
|19|腿部植入物|989,733|卓越|Divebomb|implant-leg-divebomb-superior|0.980|0.425|高|
|20|腿部植入物|29,893|强化|Evasive Maneuvers|implant-leg-evasive-maneuvers-enhanced|0.965|0.453|高|
|21|腿部植入物|349,893|豪华|Evasive Maneuvers|implant-leg-evasive-maneuvers-deluxe|0.965|0.453|高|
|22|腿部植入物|669,893|卓越|Evasive Maneuvers|implant-leg-evasive-maneuvers-superior|0.965|0.453|高|
|23|腿部植入物|989,893|豪华|Crouching Tiger|implant-leg-crouching-tiger-deluxe|0.605|0.019|低|
|24|腿部植入物|29,1053|免费 · 强化|Adrenal Converter|implant-leg-adrenal-converter-enhanced|0.855|0.000|低|

