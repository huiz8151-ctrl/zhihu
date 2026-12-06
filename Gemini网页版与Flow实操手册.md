# 《知途辩场》Gemini 网页版 / Google Flow 专属两步出片手册（中英对照 · 无表情纯肢体版）

> **使用说明**：复制到 Gemini 网页版 / Flow 时，**只复制英文代码块里的内容**；下方的「中文对照」方便你核对画面与动作。  
> **刘看山表演铁律（已全部锁定）**：**完全没有嘴巴、没有任何面部表情变化**（脸上永远只有固定的小黑豆眼和大黑鼻子），所有交流全部通过**点头、摇头、歪头、招手、比手势、轻快弹跳**等纯肢体动作完成。  
> **变身前 3 只（参考图 A）**：`output/video_refs/变身前3只刘看山参考图.png`（左·生活家 / 中·学者 / 右·宇航员）  
> **变身后 3 只（参考图 B）**：`output/video_refs/变身后3只刘看山参考图.png`（左·画家 / 中·工程师 / 右·园丁）

---

## 一、Gemini 网页版 / Google Flow 黄金工作流

1. **第 0 步 — 锁定主角与书桌**：先在 Gemini 网页版生成 **镜头 1 的 16:9 高清图**，选最满意的下载保存到电脑里（后面文档里统一叫它 **【镜头1生成的男生和书桌图】**）。后续有男生或书桌的镜头，都把它和对应的刘看山参考图一起上传，保证房间和男生不走样。
2. **Step 1 — 生成 16:9 首帧图**（镜头 4B、9B 附尾帧图，适配 Flow 的 **Frames to Video 首尾帧**）。
3. **Step 2 — 首帧图转 Veo 视频**（全场已锁定**仅保留纯音效 SFX，严禁 BGM 配乐和任何说话声**，方便你在剪映里统一铺整首 BGM；中文文字后期在剪映加）。

---

## 二、逐镜实操提示词（上篇：镜头 1–4）

### 镜头 1：产品痛点——海量经验不知选哪个（5s）
- **上传参考图**：上传你刚刚截屏的**知乎搜索结果网页截图**（生成满意后存为 `【镜头1生成的男生和书桌图】`，作为全片男生与书桌基准图）
- **① Gemini 网页版生首帧图 Prompt（16:9）**：
  ```text
  Generate a 16:9 cinematic 3D animated film still in Pixar style. Cozy modern study room at night with a warm amber desk lamp on the left and soft cool light from a sleek black wide computer monitor on a light oak wooden desk (with a mechanical keyboard, mouse, notebook, and white mug). IMPORTANT: Display the EXACT uploaded Zhihu search results webpage screenshot faithfully and clearly on the computer monitor screen with natural screen perspective, subtle glass reflection, and bright screen glow—do NOT replace or distort its layout, keep its white background, blue Zhihu logo, search bar, dense vertical list of AI learning experience posts, and right sidebar clearly recognizable on the monitor. Sitting at the desk in a three-quarter side-rear view is a 24-year-old East Asian young man with slightly messy short black hair wearing a clean light-grey hoodie; he is angled so both the full glowing monitor screen displaying the uploaded webpage and his frustrated side-profile face are clearly visible in the frame. His right hand rests on the mouse while his left hand props up his forehead in exhaustion, eyebrows furrowed deeply in confusion as he stares at the overwhelming list of conflicting experience posts. Shallow depth of field, rich Pixar 3D lighting, ultra-detailed 4K.
  ```
  > **中文对照**：生成 16:9 皮克斯电影级 3D 动画静帧。夜晚温馨书房，左暖黄台灯，原木书桌上放黑色宽屏显示器、键盘鼠标笔记和白杯。**重点**：将上传的这张**真实知乎搜索结果网页截图**完整、清晰、不走样地显示在电脑显示器屏幕上，带自然的屏幕透视和轻微玻璃反光（保留白底、蓝色知乎 Logo、搜索栏、一长串密密麻麻的 AI 学习经验帖和右侧栏）。24 岁浅灰卫衣、黑短发微蓬松的东亚年轻男生坐在桌前，采用**侧后四分之三机位**，让画面同时清楚拍到显示器上的真实网页内容和男生烦躁纠结的侧脸——右手握鼠标，左手无奈扶额，眉头紧锁地盯着海量经验帖不知如何选择。浅景深，电影级 3D 光影，4K。
- **② Veo 图生视频 Prompt（上传上面首帧图｜总时长 5s）**：
  ```text
  Total duration: 5 seconds, slow smooth dolly-in camera movement slightly closer to the young man and the computer monitor. Keep the exact Zhihu webpage layout from the starting frame clearly visible on the monitor throughout. [0s–2.5s] The young man nervously scrolls his mouse wheel up and down, making the dense list of AI learning experience posts on the screen scroll smoothly up and down as his eyes scan across the screen. [2.5s–5s] He lets out a quiet tired sigh, furrows his brows tighter, rubs his temple slowly with his left hand, and pauses staring at the endless posts in overwhelm and indecision. Keep the lighting, hoodie, desk, and monitor screen faithful to the starting frame. Audio: Strictly NO background music (no BGM), NO speech, NO dialogue, NO voices. Pure sound effects only: rapid mouse scroll wheel clicks (0s–2.5s), subtle desk ambiance, and a soft quiet sigh (2.5s–3.5s).
  ```
  > **中文对照**：总时长 **5 秒**，镜头缓慢平稳微推向男生与显示器，屏幕全程保持真实知乎布局清晰。**【0–2.5 秒】** 男生焦躁地上下滚动滚轮，屏幕里的 AI 经验帖随之上下滚动，他眼神来回扫视；**【2.5–5 秒】** 他轻轻叹气、眉头锁得更紧、左手轻揉太阳穴，满脸纠结无助地停住盯着屏幕。**音效**：严禁 BGM 和说话声，0–2.5 秒急促滚轮声，2.5–3.5 秒一声轻叹。

---

### 镜头 2：破壁登场——2D 网页招手 → 男生瞥见点击 → 跃出屏幕变 3D 落桌（拆成 2A + 2B + 2C）

> **剪辑顺序**：`2A（约 2s：发现屏幕右下角 2D 刘看山招手）` → `2B（约 2.5s：反拍男生正脸瞥向右下角、好奇并移动鼠标）` → `2C（约 5s：光标点击 2D 刘看山 → 破壁跃出屏幕变成 3D 手办落在真实桌面招手）`  
> **只需生成 3 张静帧**：**静帧 2A（二维在屏幕内）**、**静帧 2B（男生正脸反打）**、**静帧 2C（三维在真实桌面）**；其中 **2C 视频直接用 Flow「首帧 = 静帧 2A，尾帧 = 静帧 2C」** 生成，实现最丝滑的 2D→3D 破壁变身！

- **2A（静帧 1 + 视频：拍约 3/4 个屏幕局部，三只迷你 2D 小挂件在右下角招手，2–3s）**
  - **上传参考图**：`【镜头1生成的男生和书桌图】` + **你的知乎搜索网页截图** + `变身前3只刘看山参考图.png`
  - **① Gemini 生成静帧 2A（二维小挂件在屏幕右下角，16:9）**：
    ```text
    Using the same cozy night study desk, monitor, lighting, and props from the first image, shift the camera into a MUCH MORE FRONT-FACING view of the computer monitor—only a very gentle 15-degree angle from the right looking slightly left (keeping the general orientation consistent with the first image so it does NOT flip to the opposite side: the white mug, potted green plant, and wooden bookshelf are softly visible on the right edge, while the monitor faces almost straight toward the viewer). Frame a closer partial view showing ONLY about 3/4 of the computer monitor screen (the far-left quarter of the screen is naturally cropped off the left frame edge), clearly showing the right three-quarters of the glowing webpage and the wooden desk edge below it. KEEP the existing desk items from the first image intact in the lower foreground (the black-and-grey mechanical keyboard, black mouse, white ceramic mug, and corner of the open notebook—do NOT erase desk objects, and no 3D figurines are on the desk yet). On the monitor screen, display the EXACT uploaded Zhihu search results webpage screenshot cleanly and clearly. Tucked neatly into the very bottom-right corner white margin of the webpage—at a TINY floating web-widget size (all three characters combined take up ONLY about 12%–15% of the screen width and ~12% of the screen height, tiny and cute like a corner website mascot widget, NOT huge and NOT overlapping the main post list)—place the three characters from the third reference sheet kept strictly in their original FLAT 2D hand-drawn illustration style with thin dark outlines (coral sweater & red scarf, blue suit & round glasses, lilac spacesuit & clear helmet; big black noses, fixed tiny dot eyes, strictly MOUTHLESS blank expressionless faces). The three tiny flat 2D characters huddle closely together as a mini corner widget with slight cute varied waving quirks. 16:9, cinematic shallow depth of field matching the first image, 4K.
    ```
    > **中文对照**：沿用图 1 的书桌、显示器、光影和桌上物品，但将镜头调得**更正面对着电脑屏幕**——只带约 15° 从右向左看的极轻微角度（顺着镜头 1 的大致方向绝不跳轴，右侧边缘隐约带出白杯子、绿植和书架，屏幕几乎正面朝向观众、画面清晰）。拉近只拍约 **3/4 个屏幕局部**（屏幕最左侧四分之一自然裁出画外），下方前景完整保留黑灰机械键盘、黑鼠标、白杯子和笔记本边角（不删桌面物品，此时桌上无 3D 手办）。屏幕上清晰显示上传的知乎网页截图；网页最右下角空白处放入图 3 的三只 **2D 扁平带描边刘看山（无嘴无表情）**，严格按**网页右下角迷你小挂件大小**（三只合计仅占屏幕宽度的 12%–15%、高约 12%，小巧不遮挡正文），紧挨着各自摆出可爱的微小招手动作。16:9，4K。
  - **② Veo 生成视频 2A（上传静帧 2A｜强烈建议放「尾帧」效果最丝滑，或单图直出｜总时长 2–3s）**：
    ```text
    Total duration: 2.5 to 3 seconds. Smooth, gentle slow dolly-in camera pushing steadily closer toward the bottom-right corner of the glowing computer monitor. Keep the monitor, Zhihu webpage, and desk props completely steady. [0s–1s] Inside the bottom-right white margin of the flat webpage, the three tiny flat 2D hand-drawn white arctic fox characters pop up smoothly one by one from the very bottom edge of the screen frame like cute mini web widgets (coral-sweater first, blue-suit second, lilac-spacesuit third). [1s–3s] Once popped up together in the corner, all three stay strictly flat 2D inside the screen and cheerfully wave their tiny black hands in greeting with subtle cute bobbing motion. Keep their faces strictly MOUTHLESS and completely blank expressionless (zero facial changes, no mouth). Audio: Strictly NO background music (no BGM), NO speech, NO dialogue, NO voices. Pure sound effects only: three tiny soft ascending UI pop-blips (0s–1s) followed by subtle cute wiggle clicks and quiet room tone (1s–3s).
    ```
    > **中文对照**：总时长 **2.5–3 秒**，镜头平稳缓慢地向发光显示器右下角推进。屏幕、知乎网页和桌面物品保持稳定。**【0–1 秒】** 在屏幕右下角网页空白处，三只迷你 2D 扁平刘看山依次从屏幕最底边缘轻快冒出头来（红围巾先冒、蓝西装居中、紫宇航服紧跟）；**【1–3 秒】** 三只冒齐后，保持 2D 扁平形态呆在屏幕里，开心地各自挥动黑小手打招呼、身体微微轻晃（**严格无嘴、零面部表情**）。**音效**：严禁 BGM 和说话声，0–1 秒三声轻巧可爱的“啵啵啵”冒出提示音，1–3 秒细微互动轻响与安静房间底噪。
    > 💡 *Flow 小技巧*：因为 2A 静帧里三只已经冒出来了，在 Flow 里把静帧 2A 放到 **尾帧（End Frame）**，它就会自动从“空屏幕底边冒出来”丝滑演到“三只冒齐挥手”！

- **2B（穿插反打镜头：拍男生正脸，瞥向右下角并拖鼠标准备点击，2.5–3s）**
  - **上传参考图**：`【镜头1生成的男生和书桌图】`
  - **① Gemini 生成静帧 2B（男生正脸近景，16:9）**：
    ```text
    Using the exact 24-year-old East Asian young man (messy short black hair, light-grey hoodie) and cozy night study room from the reference image: front-facing medium close-up shot from the computer monitor's perspective looking back at the young man. Soft cool screen glow illuminates his face from the front while the warm amber desk lamp glows softly in the blurred background. He is resting his chin lightly on his left hand with a slightly tired furrowed brow, looking straight ahead at the screen. 16:9, Pixar 3D cinematic still, shallow depth of field, 4K.
    ```
    > **中文对照**：沿用基准图里的 24 岁浅灰卫衣男生与夜晚书房：从显示器方向反拍男生正脸中近景，前方屏幕冷光照亮脸庞，背后暖黄台灯柔和虚化。他左手轻托下巴，眉头微皱略显疲惫，正看着屏幕前方。16:9，皮克斯 3D 静帧，4K。
  - **② Veo 生成视频 2B（上传静帧 2B｜总时长 3s）**：
    ```text
    Total duration: 3 seconds, steady front-facing close-up. [0s–0.8s] The young man stares tiredly ahead, then his eyes suddenly glance down toward the bottom-right corner of his monitor (off-screen lower-left of camera). [0.8s–2s] His tired brows lift slightly in mild surprise and curiosity; he lowers his left hand from his chin and leans slightly forward with focused interest. [2s–3s] Keeping his eyes locked on that corner, his right shoulder and arm shift slightly as he glides his computer mouse over and clicks once crisply. Keep lighting and room identical. Audio: Strictly NO background music (no BGM), NO speech, NO dialogue, NO voices. Pure sound effects only: quiet room tone (0s–2s), soft mouse-gliding rustle on desk pad (2s–2.6s), followed by one crisp distinct mouse click at 2.7s.
    ```
    > **中文对照**：总时长 **3 秒**，正脸近景保持稳定。**【0–0.8 秒】** 男生原本疲惫看前方，眼神突然向屏幕右下角一瞥；**【0.8–2 秒】** 眉梢微扬露出好奇，放下托腮左手并微微前倾专注盯住右下角；**【2–3 秒】** 目光锁定该处，右肩微动拖动鼠标并在第 2.7 秒“咔嗒”清脆点一下左键。**音效**：严禁 BGM 和说话声，仅鼠标滑动轻响 + 一声清脆鼠标点击声。

- **2C（静帧 2 + Flow 首尾帧破壁视频：鼠标点击 2D → 跃出屏幕变 3D 手办落桌招手，5s）**
  - **上传参考图**：`【镜头1生成的男生和书桌图】` + **你的知乎搜索网页截图** + `变身前3只刘看山参考图.png`
  - **① Gemini 生成静帧 2C（尾帧：三维形态落到真实桌面，16:9）**：
    ```text
    Using the same cozy night study desk, monitor, lighting, and desk props from the first image, frame a nearly front-facing view of the monitor and desk (just a very gentle 15-degree angle from the right looking slightly left—matching the natural orientation of shot 2A without flipping sides, keeping the black-and-grey mechanical keyboard, black mouse, white ceramic mug, open notebook, potted plant, and wooden bookshelf intact). Display the EXACT uploaded Zhihu search results webpage screenshot cleanly on the monitor screen (with its bottom-right corner white margin now completely EMPTY since the mini 2D characters have jumped out). Slightly pulled back from shot 2A to clearly show the oak wooden desk space between the monitor base and the mechanical keyboard: standing naturally clustered together right on the real wooden desk (between the monitor and keyboard/mug) are the exact three characters from the third reference sheet converted into adorable solid 3D matte soft-vinyl designer toy figurines about 10–12cm tall (chubby egg-shaped white bodies, pointy ears, big glossy round black noses, fixed tiny black dot eyes, thin black limbs, white round tails, strictly MOUTHLESS completely blank expressionless faces with NO mouth at all): coral sweater & red scarf, slate-blue suit & round glasses, and lilac spacesuit & clear helmet. Casting soft realistic shadows on the wood, do NOT place them in a stiff identical row; stagger their positions and angles naturally with distinct cute waving quirks (red-scarf angled slightly inward tilting its head waving one hand, blue-suit slightly forward resting one hand on its hip while waving, lilac-spacesuit leaning playfully forward waving with a little bounce). 16:9, Pixar 3D cinematic still, no text, 4K.
    ```
    > **中文对照**：沿用图 1 的书桌、光影和全部桌上物品（黑灰机械键盘、黑鼠标、白杯子、笔记本、绿植、书架完整保留），采用**几乎正面朝向屏幕和书桌的视角**（仅从右向左带约 15° 极轻角度，顺接 2A 不跳轴）。屏幕继续显示知乎网页截图（此时右下角小挂件位置已空）。镜头比 2A 略微拉远，清晰拍到显示器与键盘/白杯子之间的木桌：图 3 的三只刘看山已经实体化为约 10–12 厘米高的**真实 3D 磨砂盲盒手办**（**严格无嘴、零面部表情**），在木桌上投下柔和阴影，自然紧凑簇拥站在一起，各有各的错落朝向与可爱挥手小动作。16:9，无文字，4K。
  - **② Google Flow 首尾帧转视频 Prompt（首帧上传 静帧 2A，尾帧上传 静帧 2C｜总时长 5s）**：
    ```text
    Total duration: 5 seconds. [0s–1s] Starting from the first frame, a small white mouse cursor glides onto the three tiny flat 2D characters in the bottom-right corner of the monitor and clicks once, triggering a bright sky-blue light ripple on the screen glass. [1s–3.2s] Smooth camera pull-back from the screen corner to reveal the wooden desk: one by one, the three flat 2D characters leap straight out through the glowing blue ripple, seamlessly transforming in mid-air from flat 2D illustrations into solid chubby 3D matte vinyl figurines with sparkling blue light particles, landing with cute bouncy weight onto the real oak desk between the monitor and keyboard (matching the final frame). [3.2s–5s] Settled naturally together on the desk, all three 3D figurines wave their tiny black hands and bounce gently toward the viewer. Keep their faces strictly MOUTHLESS and completely blank expressionless (zero facial movement, no mouth at all). Audio: Strictly NO background music (no BGM), NO speech, NO dialogue, NO voices. Pure sound effects only: one crisp mouse click chime (0.7s), three playful magical 2D-to-3D pop-and-whoosh sounds (1s–2.8s), and three soft bouncy thumps landing on wood (2s–3.2s).
    ```
    > **中文对照**：总时长 **5 秒**。**【0–1 秒】** 白色鼠标光标滑到屏幕右下角 2D 小挂件上点一下，屏幕荡开知乎蓝光波；**【1–3.2 秒】** 镜头随跳跃平滑拉远，三只 2D 小精灵依次跃出屏幕，在半空穿过蓝光涟漪瞬间由 2D 扁平画风丝滑实体化为 3D 磨砂手办，带着蓝光粒子 Q 弹落在木桌上（衔接静帧 2C）；**【3.2–5 秒】** 落地站稳后三只 3D 手办自然挥手轻弹打招呼（**严格无嘴、零面部表情**）。**音效**：严禁 BGM 和说话声，0.7 秒鼠标点击音、1–2.8 秒三声破壁跃出音效、2–3.2 秒三声木桌落地轻响。
- **后期加字（剪映）**：在 **2C 结尾** 三只 3D 手办落地招手时，上方淡入干净文字：**“跟我们说说你的难题”**。

---

### 镜头 3：刘看山肩部低视角仰拍用户思考（5s）
- **上传参考图**：`【镜头1生成的男生和书桌图】` + `变身前3只刘看山参考图.png`
- **① Gemini 网页版生首帧图 Prompt（16:9）**：
  ```text
  Using the exact 24-year-old East Asian young man in the light-grey hoodie and cozy study room from the first image, and the exact three mouthless 3D matte white arctic fox figurines from the second reference sheet (coral sweater & red scarf, blue suit & round glasses, lilac spacesuit & helmet): extreme low-angle over-the-shoulder shot from behind the three tiny figurines standing on the wooden desk. Their cute round white backs, pointy ears, and outfits are softly blurred in the bottom foreground as they tilt their heads upward. Looking up at the young man sitting at the desk; he looks down gently at the tiny figurines, resting his chin thoughtfully on his hand, pondering a problem. Leave clean, empty, softly blurred dark-warm background space to the right of his head (strictly no thought bubble, no mist, no floating icons or graphics). 16:9, 3D cinematic still, no text, 4K.
  ```
  > **中文对照**：沿用图 1 的浅灰卫衣男生与书房、图 2 的三只无嘴 3D 磨砂刘看山。极低角度过肩仰拍：底部前景虚化着三只小精灵站在木桌上的背影与尖耳，它们仰起头；主体仰拍坐在桌前的男生，他低头看着小精灵，手托下巴认真思考。脑袋右侧纯留白，只保留干净虚化的暗暖色房间背景（不要任何气泡、雾气或图标）。16:9，无文字，4K。
- **② Veo 图生视频 Prompt（上传上面首帧图｜总时长 4–5s）**：
  ```text
  Total duration: 4.5 seconds, very subtle slow push-in maintaining this exact low-angle over-the-shoulder perspective. [0s–2s] The three tiny white fox figurines in the blurred foreground gently tilt their heads side to side attentively (pure head motion, no facial expressions) while the young man looks down at them and blinks thoughtfully. [2s–4.5s] He taps his chin lightly with one finger as his brows relax into focused curiosity, holding a quiet pondering pose. Keep the background space to the right of his head completely clean and empty with no visual effects or bubbles. Audio: Strictly NO background music (no BGM), NO speech, NO dialogue, NO voices. Pure sound effects only: very quiet cozy room tone and subtle soft cloth rustle.
  ```
  > **中文对照**：总时长 **4.5 秒**，极低角度过肩仰拍极缓微推。**【0–2 秒】** 前景虚化的三只小精灵轻轻歪头倾听（纯头部动作），男生低头看着它们眨眼思索；**【2–4.5 秒】** 他手指轻点下巴、眉头舒展保持专注思考，脑袋右侧背景全程干净纯留白无任何气泡特效。**音效**：严禁 BGM 和说话声，只有安静房间底噪与细微衣物声。
- **后期加字**：气泡里写 **“零基础转 AI，先学机器学习还是直接学大模型？”**

---

### 镜头 4：齐比 OK → 吸取经验 → 变身为画家 / 工程师 / 园丁（拆 4A + 4B）

- **4A（比 OK + 转身吸取经验帖，5s）**｜上传：`【镜头1生成的男生和书桌图】` + `变身前3只刘看山参考图.png`
  - **① 首帧图 Prompt**：
    ```text
    Using the exact wooden desk and glowing monitor background from the first image, and the exact three 3D matte soft-vinyl white arctic fox figurines from the second reference sheet (left: coral sweater & red scarf, center: blue suit & round glasses, right: lilac spacesuit & helmet; big round black noses, fixed tiny dot eyes, thin black limbs, completely MOUTHLESS blank expressionless faces with NO mouth at all): eye-level medium close-up of the three 13cm figurines clustered closely together on the wooden desk in natural staggered positions with varied facing angles and cute individual body quirks (NOT a stiff identical row): the red-scarf one leans slightly right giving a crisp OK sign, the blue-suit glasses one tilts its head slightly forward giving an OK sign while adjusting its stance, and the lilac-spacesuit one hops slightly angled left flashing an enthusiastic OK hand gesture. 16:9, 3D cinematic lighting, no text, 4K.
    ```
    > **中文对照**：沿用图 1 的木桌与发光显示器背景、图 2 的初始三只 3D 磨砂刘看山（**完全无嘴、无面部表情**）。平视中近景：三只自然聚在一起、错落站位、朝向与姿势各具小俏皮（不要死板一字排开），各自用独特小姿态比出“OK”手势（红围巾微侧倾比 OK、蓝西装微歪头前倾比 OK、紫宇航服微踮脚俏皮比 OK）。16:9，无文字，4K。
  - **② Veo 视频 Prompt（上传 4A 首帧图｜总时长 5s）**：
    ```text
    Total duration: 5 seconds, dynamic slight orbit push-in camera. [0s–1.5s] The three tiny white arctic fox figurines nod their heads crisply in unison while holding their cute "OK" hand gestures. [1.5s–2.5s] All three swiftly spin around together to face the glowing computer monitor behind them and spread both tiny black arms wide. [2.5s–5s] Instantly, the monitor bursts with vibrant blue light, and hundreds of glowing miniature webpage cards and swirling blue data light-streams rush out of the screen like three luminous vortexes, streaming directly into the three figurines as they glow brighter with energy. Strictly MOUTHLESS blank faces with zero facial expression changes—express purely through crisp nodding and body gestures. Audio: Strictly NO background music (no BGM), NO speech, NO dialogue, NO voices. Pure sound effects only: crisp playful sparkle chimes (0s–1.5s), quick nimble spin whoosh (1.5s–2.5s), and rising energetic magical data-absorption vortex sound effects (2.5s–5s).
    ```
    > **中文对照**：总时长 **5 秒**，镜头动感微环绕推进。**【0–1.5 秒】** 三只比着 OK 同步干脆点头；**【1.5–2.5 秒】** 利落转身面向身后屏幕并张开双臂；**【2.5–5 秒】** 屏幕骤然迸发知乎蓝光，数百张微缩发光帖与数据光流化作三道漩涡高速吸入它们体内（**严格无嘴、零面部表情**）。**音效**：严禁 BGM 和说话声，0–1.5 秒星光音、1.5–2.5 秒转身轻风声、2.5–5 秒上升的能量数据吸入音效。

- **4B（流光特效变身 → 画家、工程师、园丁登场，5s）**｜上传：`【镜头1生成的男生和书桌图】` + `变身后3只刘看山参考图.png`
  - **① 尾帧图 Prompt（给 Flow 尾帧锁定）**：
    ```text
    Using the exact wooden desk and glowing blue computer monitor background from the first image, and converting the exact three characters from the second reference sheet into adorable 3D matte soft-vinyl designer toy figurines (chubby egg-shaped white arctic foxes, big round glossy black noses, fixed tiny black dot eyes, thin black limbs, white round tails, strictly MOUTHLESS completely blank expressionless faces with NO mouth at all): eye-level medium close-up of the three newly transformed 13cm figurines grouped dynamically together on the desk in natural staggered hero poses with distinct angles and lively little quirks (NOT identical rigid stances)—LEFT is the Painter (dusty-rose pink beret, pink artist apron with two paintbrushes in chest pocket) turned slightly inward resting one tiny hand on its hip with head tilted slightly; CENTER is the Engineer (sky-blue framed transparent goggles on forehead, slate-blue work jacket) stepping slightly forward adjusting its goggles with one hand; RIGHT is the Gardener (sage-green overalls with chest pocket) angled slightly inward with hands tucked casually near its overall pockets and a subtle confident tilt. Soft lingering pink, blue, and sage-green magical sparkles float around them. 16:9, 3D cinematic still, no text, 4K.
    ```
    > **中文对照**：沿用图 1 的木桌与蓝光显示器，将图 2 的变身后三只转为 3D 磨砂手办（**完全无嘴、无面部表情**）：平视中近景，三只自然聚在一起摆出各具特色、朝向错落的帅气亮相小姿势（不要复制粘贴死板站姿）——**左：画家**（玫瑰粉贝雷帽+围裙画笔）微侧身单手叉腰歪头；**中：工程师**（天蓝护目镜+灰蓝夹克）微微跨前半步、单手扶了一下护目镜；**右：园丁**（鼠尾草绿背带裤）微朝内侧站立、小手自然搭在背带裤口袋边。周围飘着粉、蓝、绿星光。16:9，无文字，4K。
  - **② Flow 首尾帧转视频 Prompt（首帧填 4A 末帧截图，尾帧填 4B 图｜总时长 4.5s）**：
    ```text
    Total duration: 4.5 seconds. [0s–2s] Dazzling swirling ribbons of rose-pink, sky-blue, and sage-green stardust wrap tightly around the three little white fox figurines as they levitate slightly and spin cleanly in mid-air. [2s–3s] In a bright burst of soft light, their outfits transform completely into the three specialist outfits in the final frame (pink beret Painter on left, blue-goggles Engineer in center, sage-green overalls Gardener on right). [3s–4.5s] They land crisply with a subtle bounce on the wooden desk, turn toward the camera into their staggered hero stances, and give a synchronized ready head nod. Keep their faces strictly MOUTHLESS and completely expressionless (zero facial movement, no mouth at all). Audio: Strictly NO background music (no BGM), NO speech, NO dialogue, NO voices. Pure sound effects only: sparkling magical transformation swirl (0s–2s), crisp bright chime burst (2.2s), and soft bouncy landing thuds on wood (3s–3.6s).
    ```
    > **中文对照**：总时长 **4.5 秒**。**【0–2 秒】** 粉、蓝、绿三色星尘丝带缠绕三只升空旋转；**【2–3 秒】** 柔和光爆中装扮彻底切换为画家、工程师、园丁；**【3–4.5 秒】** 利落轻弹落地、摆好错落帅气姿势并同步点一下头（**严格无嘴、零面部表情**）。**音效**：严禁 BGM 和说话声，0–2 秒旋转魔法声、2.2 秒清脆光爆铃声、3–3.6 秒木桌落地轻响。

---

## 三、逐镜实操提示词（下篇：镜头 6–13，变身后：画家 / 工程师 / 园丁）

> *（此处剪辑插入 **镜头 5：实机演示**）*

---

### 镜头 6：热烈讨论 + 空中思维导图节点 + 停下仰拍询问用户（拆 6A + 6B）

- **6A（用户肩部视角：三只激烈讨论 + 空中生长思维导图节点，5s）**｜上传：`【镜头1生成的男生和书桌图】` + `变身后3只刘看山参考图.png`
  - **① 首帧图 Prompt**：
    ```text
    Using the exact study desk, warm-blue lighting, and young man in a light-grey hoodie from the first image, and the exact three 3D matte soft-vinyl white arctic fox figurines from the second reference sheet (LEFT: Painter in dusty-rose beret and pink apron with brushes; CENTER: Engineer in sky-blue goggles and blue work jacket; RIGHT: Gardener in sage-green overalls; big round black noses, fixed tiny dot eyes, strictly MOUTHLESS blank expressionless faces with NO mouth at all): high-angle over-the-shoulder shot past the young man's softly blurred grey hoodie shoulder on the left foreground. On the wooden desk, the three 13cm figurines stand in a tight semi-circle actively gesturing toward each other in animated debate. Floating in mid-air above them are early glowing translucent 3D holographic mind-map nodes (soft rose, sky-blue, and sage-green rounded cards) linked by delicate luminous curved lines. 16:9, 3D cinematic still, no text, 4K.
    ```
    > **中文对照**：沿用图 1 的书桌光影与浅灰卫衣男生、图 2 的画家/工程师/园丁 3D 磨砂手办（**完全无嘴、零面部表情**）。高角度过肩视角：左前景虚化着男生卫衣肩膀；木桌上三只围成半圆互相打手势激烈讨论。头顶半空飘着最初几枚粉/蓝/绿发光 3D 思维导图节点与发光连线。16:9，无文字，4K。
  - **② Veo 视频 Prompt（上传 6A 首帧图｜总时长 5s）**：
    ```text
    Total duration: 5 seconds, keeping the exact over-the-shoulder framing with a very gentle slow drift. [0s–3.8s] Animate the three tiny white fox figurines debating energetically using purely head and limb motions—the Painter waves both arms gesturing arcs in the air and nods rapidly, the Engineer shakes its head slightly while pointing decisively with one hand, and the Gardener tilts its head while alternating both hands up and down to weigh options. As they gesture, dozens of glowing translucent 3D mind-map nodes and luminous colored connecting lines dynamically pop into existence and branch outward in mid-air above them like a growing knowledge graph. [3.8s–5s] Suddenly all three freeze together and tilt their heads up toward the young man's shoulder in the foreground as if pausing to ask him a question. Strictly MOUTHLESS blank faces with zero facial expression changes. Audio: Strictly NO background music (no BGM), NO speech, NO dialogue, NO voices. Pure sound effects only: lively cute rapid soft plinks and holographic node-bloom chimes (0s–3.8s), then a crisp quiet pause beat with one soft curious chime (4s–5s).
    ```
    > **中文对照**：总时长 **5 秒**，过肩视角微缓平移。**【0–3.8 秒】** 三只纯靠头部与肢体激烈辩论（画家挥双臂快点头、工程师微摇头果断指点、园丁歪头双手权衡），空中不断弹出几十枚发光 3D 思维导图节点与彩色连线；**【3.8–5 秒】** 三只突然齐刷刷定住，一起抬头望向前景中的男生。**严格无嘴、零面部表情变化**。**音效**：严禁 BGM 和说话声，0–3.8 秒灵动节点弹出叮咚音，4–5 秒停顿配一声轻柔提示音。

- **6B（刘看山肩部低视角仰拍用户，等待回答，4s）**｜上传：`【镜头1生成的男生和书桌图】` + `变身后3只刘看山参考图.png`
  - **① 首帧图 Prompt**：
    ```text
    Using the exact 24-year-old East Asian young man in the light-grey hoodie and cozy night study from the first image, and the exact three mouthless 3D matte white arctic fox figurines from the second reference sheet (pink beret Painter, blue-goggles Engineer, sage-green overalls Gardener): extreme low-angle over-the-shoulder shot from behind the three tiny figurines standing on the desk. Their round white backs, pink beret, blue goggles strap, and pointy ears are softly blurred in the bottom foreground, with a few soft glowing holographic mind-map nodes and a cute glowing blue question-mark hologram floating beside them. Looking up at the young man leaning slightly forward with attentive surprised eyes, realizing they are asking for his input. 16:9, 3D cinematic still, no text, 4K.
    ```
    > **中文对照**：沿用图 1 的浅灰卫衣男生与书房、图 2 的画家/工程师/园丁无嘴 3D 小精灵。极低角度过肩仰拍：底部前景虚化三只背影与尖耳，旁边飘着几枚思维导图节点与蓝色发光问号。仰拍桌前男生微微前倾，眼神专注反应过来。16:9，无文字，4K。
  - **② Veo 视频 Prompt（上传 6B 首帧图｜总时长 3.5s）**：
    ```text
    Total duration: 3.5 seconds, very subtle slow push-in toward the young man. [0s–1.5s] The three blurred little fox figurines in the bottom foreground tilt their heads sideways in unison while the glowing floating question mark gently bobs beside them (pure head-tilt motion). [1.5s–3.5s] The young man blinks in realization, gives a gentle understanding smile, and nods subtly ready to share his answer. Audio: Strictly NO background music (no BGM), NO speech, NO dialogue, NO voices. Pure sound effects only: a single soft curious UI pop chime (0.5s) and very quiet room tone.
    ```
    > **中文对照**：总时长 **3.5 秒**，缓慢微推男生。**【0–1.5 秒】** 前景虚化的三只齐齐侧歪脑袋，发光问号轻轻浮动；**【1.5–3.5 秒】** 男生眨眼领会、温和一笑并微微点头准备回答。**音效**：严禁 BGM 和说话声，0.5 秒一声轻柔问号弹出提示音与安静底噪。

---

### 镜头 7：用户回应补充，三只继续激烈讨论（5s）
- **上传参考图**：`【镜头1生成的男生和书桌图】` + `变身后3只刘看山参考图.png`（可顺便传 **6A 首帧图** 锁机位）
- **① 首帧图 Prompt**：
  ```text
  Keep the exact same high-angle over-the-shoulder desk composition and lighting as shot 6A (the young man's light-grey hoodie shoulder and his hand gesturing warmly in the left blurred foreground as he explains his situation). On the wooden desk, the three 13cm 3D matte soft-vinyl white arctic fox figurines (pink beret Painter, blue-goggles Engineer, sage-green overalls Gardener; fixed tiny dot eyes, big round black noses, strictly MOUTHLESS completely blank expressionless faces with NO mouth at all) have their heads tilted upward toward the young man beneath the floating translucent holographic mind-map nodes. 16:9, 3D cinematic still, no text, 4K.
  ```
  > **中文对照**：保持与 6A 一致的过肩构图与光影（左前景虚化男生卫衣肩与说话比划的手势）。木桌上，画家、工程师、园丁三只 3D 手办（**完全无嘴、零面部表情**）在发光思维导图下方齐齐仰起头面向男生。16:9，无文字，4K。
- **② Veo 视频 Prompt（上传上面首帧图｜总时长 5s）**：
  ```text
  Total duration: 5 seconds, steady over-the-shoulder view with subtle push-in. [0s–1.5s] In the blurred left foreground, the young man nods gently and gestures naturally with his hand while answering. [1.5s–2.6s] Immediately, the three tiny white fox figurines react purely through lively body language—nodding their heads briskly together twice and raising one tiny black hand upward. [2.6s–5s] All three spin right back toward each other to dive energetically back into waving, pointing, nodding, and head-shaking gestures while the glowing 3D holographic mind-map above them surges back to life, rapidly sprouting bright new branching nodes and neatly reorganizing its glowing connecting lines. Keep their faces strictly MOUTHLESS and completely blank expressionless (zero facial animation). Audio: Strictly NO background music (no BGM), NO speech, NO dialogue, NO voices. Pure sound effects only: quiet room tone (0s–1.5s), crisp bright "aha!" sparkle chimes (1.6s–2.4s), and rapid crystalline holographic network-building clicks (2.6s–5s).
  ```
  > **中文对照**：总时长 **5 秒**，过肩微推。**【0–1.5 秒】** 前景男生温和点头并自然打手势回应；**【1.5–2.6 秒】** 三只立刻纯靠肢体反应——齐刷刷干脆点头两下并举起一只小手；**【2.6–5 秒】** 迅速转回彼此继续热烈辩论，头顶 3D 发光思维导图重新亮起并飞快长出新分支与规整连线（**严格无嘴、零面部表情**）。**音效**：严禁 BGM 和说话声，1.6 秒顿悟清脆叮咚音，2.6–5 秒晶体连网音效。

> *（此处剪辑插入 **镜头 8：实机演示——多角色讨论过程 + 用户中途补充输入**）*

---

### 镜头 9：近景达成共识 → 答案传回屏幕 → 齐指屏幕（拆 9A + 9B）

- **9A（近距离拍三只互相对视点头达成共识，5s）**｜上传：`【镜头1生成的男生和书桌图】` + `变身后3只刘看山参考图.png`
  - **① 首帧图 Prompt**：
    ```text
    Using the exact wooden desk and glowing computer monitor background from the first image, and converting the exact three characters from the second reference sheet into adorable 3D matte soft-vinyl designer toy figurines (LEFT: Painter in dusty-rose pink beret and apron with brushes; CENTER: Engineer in sky-blue goggles and blue work jacket; RIGHT: Gardener in sage-green overalls; big round black noses, fixed tiny dot eyes, thin black limbs, strictly MOUTHLESS completely blank expressionless faces with NO mouth at all): eye-level intimate close-up of the three 13cm figurines huddled naturally close together in a lively little circle-arc on the wooden desk with distinct body angles (NOT stiffly lined up): the Painter on the left angled slightly toward the center with one hand near its apron pocket, the Engineer in the center slightly leaning forward, and the Gardener on the right angled inward tilting its head subtly. Directly above them, the glowing holographic mind-map has neatly converged into a radiant, crystal-clear sky-blue glowing sphere of light. 16:9, 3D cinematic still, no text, 4K.
    ```
    > **中文对照**：沿用图 1 的木桌与蓝光显示器背景，以及图 2 的画家/工程师/园丁 3D 磨砂手办（**完全无嘴、零面部表情**）。平视近距离特写：三只自然紧凑围成微弧形站在一起、朝向错落各有小动作（左画家微朝中间站、手轻扶围裙口袋；中工程师微微前倾；右园丁向内侧微歪头）。它们正上方已汇聚成一颗晶莹的天蓝发光光球。16:9，无文字，4K。
  - **② Veo 视频 Prompt（上传 9A 首帧图｜总时长 4.5–5s）**：
    ```text
    Total duration: 5 seconds, intimate close-up with a very gentle camera arc. Beneath the softly pulsing radiant blue light orb: [0s–1.6s] First, the left Painter and center Engineer turn their heads toward each other and give a synchronized clear head nod. [1.6s–3.2s] Next, both turn their heads together toward the right Gardener, who responds with a clear single head nod. [3.2s–5s] Finally, all three figurines turn their heads forward toward the camera together and perform a unified synchronized head nod. Keep their faces strictly MOUTHLESS and completely expressionless (zero facial movement, no mouth, no smiling—communicate purely through clear head-turning and nodding). Audio: Strictly NO background music (no BGM), NO speech, NO dialogue, NO voices. Pure sound effects only: soft glowing crystal hum throughout and three delicate sequential affirmation chimes synced cleanly at 1.2s, 2.7s, and 4.1s.
    ```
    > **中文对照**：总时长 **5 秒**，近距离微弧形缓移特写。发光蓝球下方：**【0–1.6 秒】** 左画家与中工程师互相转头对视、同步清晰点头；**【1.6–3.2 秒】** 两只一起转头看向右园丁，园丁清晰回点一下头；**【3.2–5 秒】** 三只齐刷刷转头面向镜头，整齐同步点头（**严格无嘴、零面部表情**）。**音效**：严禁 BGM 和说话声，柔和光球微鸣 + 1.2s / 2.7s / 4.1s 三声随点头触发的肯定提示音。

- **9B（合力将发光答案传回屏幕 + 齐指向屏幕，5s）**｜上传：`【镜头1生成的男生和书桌图】` + `变身后3只刘看山参考图.png`（首帧用 **9A 末帧截图**）
  - **① 尾帧图 Prompt（可选，给 Flow 做尾帧锁定）**：
    ```text
    Using the exact same eye-level close-up on the wooden desk and the exact three 3D matte soft-vinyl white arctic fox figurines (pink beret Painter on left, blue-goggles Engineer in center, sage-green overalls Gardener on right; fixed tiny dot eyes, big round black noses, strictly MOUTHLESS completely blank expressionless faces with NO mouth at all): the glowing blue orb has already merged into the computer monitor behind them, making the screen shine with bright, clean sky-blue light. The three figurines stand slightly angled toward the camera, all three raising and pointing their tiny black hands together toward the glowing computer monitor behind them. 16:9, 3D cinematic still, no text, 4K.
    ```
    > **中文对照**：保持与 9A 一致的平视近景与三只无嘴无表情手办造型：发光蓝球已融入身后屏幕，屏幕绽放清澈知乎蓝光。三只微侧身面向镜头，齐刷刷伸出黑小手一起指向身后的电脑屏幕。16:9，无文字，4K。
  - **② Veo / Flow 视频 Prompt（首帧填 9A 末帧，尾帧可填 9B 图｜总时长 4.5s）**：
    ```text
    Total duration: 4.5 seconds. [0s–1.8s] From the unified head nod, all three little white fox figurines raise both tiny black hands together and push the radiant glowing blue answer-orb backward toward the computer monitor behind them. [1.8s–3s] The orb glides smoothly in a sparkling trail of blue light and merges into the monitor screen, illuminating it with a clean bright blue glow. [3s–4.5s] Immediately, the three figurines turn slightly back toward the viewer, bounce lightly once, and point their tiny black hands together in unison toward the brightly glowing screen behind them. Keep their faces strictly MOUTHLESS and completely blank expressionless (zero facial movement). Audio: Strictly NO background music (no BGM), NO speech, NO dialogue, NO voices. Pure sound effects only: a silky magical light-glide whoosh (1s–2.5s), crisp radiant screen-activation chime (2.6s), and soft bouncy thud on wood (3.3s).
    ```
    > **中文对照**：总时长 **4.5 秒**。**【0–1.8 秒】** 三只合力举起小手，将发光蓝球推向身后屏幕；**【1.8–3 秒】** 光球拖着星光滑入屏幕、瞬间点亮显示器；**【3–4.5 秒】** 三只轻弹一下转向镜头，齐刷刷举手一起指向身后亮起的屏幕（**严格无嘴、零面部表情**）。**音效**：严禁 BGM 和说话声，1–2.5 秒光流滑行声、2.6 秒屏幕点亮铃音、3.3 秒轻弹声。

---

### 镜头 10：用户喜悦特写（4s）
- **上传参考图**：`【镜头1生成的男生和书桌图】`
- **① 首帧图 Prompt**：
  ```text
  Using the exact 24-year-old East Asian young man (messy short black hair, light-grey hoodie) and cozy night study room from the reference image: intimate front-three-quarter close-up of his face illuminated by soft, bright, clean sky-blue light from the computer monitor in front of him. His eyebrows are completely relaxed, his eyes sparkle with genuine clarity and delight, and a warm relieved happy smile forms on his face. Warm amber desk lamp bokeh softly glowing in the dark background. 16:9, Pixar 3D cinematic still, 4K.
  ```
  > **中文对照**：沿用基准图里的 24 岁浅灰卫衣男生与夜晚书房：正面微侧近距离面部特写，屏幕清亮柔和的蓝光照亮他的脸。他眉头完全舒展，眼神明亮欣喜，脸上浮现温暖轻松的笑容，背景是暖黄台灯虚化光斑。16:9，4K。
- **② Veo 视频 Prompt（上传上面首帧图｜总时长 3.5–4s）**：
  ```text
  Total duration: 3.5 seconds, subtle gentle push-in close-up on the young man's face bathed in soft sky-blue screen glow. [0s–1.8s] His eyes light up brightly as he reads the clear solution on screen and his brow relaxes completely. [1.8s–3.5s] His expression blossoms into a beaming, genuinely happy and relieved smile, and he gives a satisfied gentle nod. Audio: Strictly NO background music (no BGM), NO speech, NO dialogue, NO voices. Pure sound effects only: gentle soft shimmer sound (0s–1.5s) and quiet room tone.
  ```
  > **中文对照**：总时长 **3.5 秒**，镜头向蓝光映照下的男生面部缓推。**【0–1.8 秒】** 他双眼亮起、眉头彻底舒展；**【1.8–3.5 秒】** 脸上绽放出由衷开心的灿烂笑容并满意地点头。**音效**：严禁 BGM 和说话声，只有柔和微光声与安静房间底噪。

> *（此处剪辑插入 **镜头 11：实机演示——结尾结论 → 存为图谱 → 知识图谱学习 → 我的问题板块**）*

---

### 镜头 12：用户肩部视角——挥手告别，跳回屏幕（5s）
- **上传参考图**：`【镜头1生成的男生和书桌图】` + `变身后3只刘看山参考图.png`
- **① 首帧图 Prompt**：
  ```text
  Using the exact study desk, glowing blue monitor, and young man's light-grey hoodie shoulder in the blurred left foreground from the first image, and the exact three 3D matte soft-vinyl white arctic fox figurines from the second reference sheet (pink beret Painter, blue-goggles Engineer, sage-green overalls Gardener; big round black noses, fixed tiny dot eyes, strictly MOUTHLESS completely blank expressionless faces with NO mouth at all): over-the-shoulder shot looking down at the wooden desk where the three 13cm figurines stand naturally clustered together facing the young man at varied angles with individual cute farewell quirks (NOT a stiff identical row: the Painter leans slightly waving high with one hand, the Engineer tilts its head giving a crisp little wave while adjusting its goggles with the other hand, and the Gardener steps slightly forward waving warmly with both hands). 16:9, 3D cinematic still, no text, 4K.
  ```
  > **中文对照**：沿用图 1 书桌、蓝光显示器与左前景虚化的男生浅灰卫衣肩，以及图 2 的画家/工程师/园丁 3D 手办（**完全无嘴、零面部表情**）：过肩俯拍桌面，三只自然聚在一起面向男生，朝向错落且各有告别小动作（画家歪身单手高高挥手、工程师一手扶护目镜一手轻轻挥动、园丁微跨前双手热情挥别）。16:9，无文字，4K。
- **② Veo 视频 Prompt（上传上面首帧图｜总时长 5s）**：
  ```text
  Total duration: 5 seconds, camera slowly glides slightly forward toward the monitor. [0s–1.6s] From this over-the-shoulder perspective, the three tiny white fox figurines wave their little black hands goodbye to the young man and give a quick farewell head nod (strictly MOUTHLESS blank faces with zero facial expression changes). [1.6s–2.3s] All three turn around together toward the glowing computer monitor and crouch slightly. [2.3s–4.2s] They leap one after another in graceful bouncy arcs leaving soft sky-blue sparkle trails as they dive smoothly back inside the computer screen. [4.2s–5s] Gentle blue light ripples spread across the monitor glass and calm down smoothly. Audio: Strictly NO background music (no BGM), NO speech, NO dialogue, NO voices. Pure sound effects only: soft wooden pitter-patter footsteps (1.6s–2.3s), three playful bouncy whoosh-pop dives into light (2.3s–4.2s), and a gentle glass-water ripple chime (4.2s–5s).
  ```
  > **中文对照**：总时长 **5 秒**，镜头向屏幕微前移。**【0–1.6 秒】** 三只面朝男生挥手告别并轻点一下头（**严格无嘴、零面部表情**）；**【1.6–2.3 秒】** 齐齐转身面向显示器并微蹲蓄力；**【2.3–4.2 秒】** 依次轻盈跃起，拖着天蓝星光弧线跳回屏幕内；**【4.2–5 秒】** 屏幕玻璃泛起淡淡蓝波恢复平静。**音效**：严禁 BGM 和说话声，1.6 秒小脚步声、2.3–4.2 秒三声跃入光波声、4.2–5 秒轻柔屏幕涟漪声。

---

### 镜头 13：聚焦右下角招手 → 渐黑留字（6s）
- **上传参考图**：`变身前3只刘看山参考图.png`（与开头首页三只呼应；若想用变身后三只可换 `变身后3只刘看山参考图.png`）
- **① 首帧图 Prompt**：
  ```text
  Clean modern 3D motion-graphics fusion frame in 16:9: a sleek, minimalist bright white-and-Zhihu-blue Q&A webpage interface fills the screen (clean abstract white cards and subtle blue UI accents, no garbled readable text). Perched adorably clustered together in the bottom-right corner of the webpage are the exact three 3D matte soft-vinyl white arctic fox figurines from the reference sheet (coral sweater & red scarf, blue suit & round glasses, lilac spacesuit & clear helmet; big round black noses, fixed tiny dot eyes, strictly MOUTHLESS completely blank expressionless faces with NO mouth at all), arranged naturally with staggered positions, varied facing angles, and distinct cute waving quirks (NOT stiffly cloned poses: left leaning slightly waving one hand, center slightly forward tilting its head with one hand on hip and one waving, right turned slightly inward waving both tiny hands). Crisp studio commercial lighting, 4K.
  ```
  > **中文对照**：极简现代 3D 与精美网页融合（16:9）：清爽白蓝知乎风问答页面铺满画面（抽象干净卡片，无乱码字）。右下角自然簇拥站着参考图里的三只 3D 磨砂刘看山（**完全无嘴、零面部表情**），错落站位、朝向不同且各有招手小动作（左微倾单手招手、中微靠前歪头叉腰挥手、右微朝内双手热情招手）。广告棚拍光感，4K。
- **② Veo 视频 Prompt（上传上面首帧图｜总时长 5–6s）**：
  ```text
  Total duration: 5.5 seconds. [0s–3.5s] Smooth, steady cinematic zoom-in pushing smoothly toward the bottom-right corner of the clean white-and-blue webpage, bringing the three adorable 3D white arctic fox figurines into clear focus as they wave their tiny black hands and bounce gently up and down toward the audience. Keep their faces strictly MOUTHLESS and completely blank expressionless (zero facial movement, no mouth at all). [3.5s–5.5s] The entire webpage, figurines, and lighting smoothly and elegantly fade out completely into pure deep black, leaving a clean pitch-black ending frame. Audio: Strictly NO background music (no BGM), NO speech, NO dialogue, NO voices. Pure sound effects only: clean modern UI whoosh shimmer (0s–3.5s) and a soft crisp sparkle chime that fades gently into silence (3.5s–5.5s).
  ```
  > **中文对照**：总时长 **5.5 秒**。**【0–3.5 秒】** 镜头平稳流畅地向白蓝网页右下角推进聚焦，三只 3D 刘看山挥舞黑小手并轻轻弹动招手（**严格无嘴、零面部表情**）；**【3.5–5.5 秒】** 整个网页与光线平滑彻底渐暗至纯黑，留出干净黑屏。**音效**：严禁 BGM 和说话声，0–3.5 秒清爽 UI 推进微光声，3.5–5.5 秒轻脆星光音渐弱至无声。
- **后期加字（剪映定版）**：推进与渐黑时居中淡入白色主标题 **“平台经验化身智囊团，专属讨论你的难题”**，纯黑后单独停留 2 秒收官！
