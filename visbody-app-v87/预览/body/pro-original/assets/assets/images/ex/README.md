# 维塑动作图库

替代 openGym（Gym visual）的动作图：动作逻辑参照 openGym 的 catalogue（`openGymRef` 是它的动作编号，只参照、不用它的图），图由即梦重新生成，配色和 App 统一。

- 图片：`<key>.webp`，512 × 512，白底。
- 清单：`library.json`（key、中文名、英文名、肌群、器械、openGym 参照、用途）；Dart 侧 `lib/data/exercise_library.dart`（`ExerciseLibrary.of(key)`、`ExerciseLibrary.img(key)`）。
- 即梦画布：https://jimeng.jianying.com/ai-tool/ai-canvas/6e8506b6-484e-4480-8165-a29b63aa474e （模型 Seedream 5.0 Lite，1:1，2K）

## 加一个动作
1. 在 openGym `catalogue/browse/*.md` 找到动作和编号，确认动作要点。
2. 用下面的统一提示词前缀 + 动作描述在同一张画布生成：
   > 极简健身动作插画，纯白背景，单个人物居中全身，灰白色哑光三维人体模型（无五官、类似医学人体模型，光滑皮肤质感），柔和棚拍光，轻微地面投影，被锻炼的肌群用珊瑚橙色微微发光高亮，其余部分保持浅灰，器械为深灰色简洁造型，干净留白，无文字、无logo、无品牌，方形构图，风格统一的一套运动示意图之一：<动作描述，写清体位、器械、动作方向和要高亮的肌群>
3. 下载后转成 512 × 512 webp，放进本目录，补 `library.json` 和 `exercise_library.dart`。
4. 和已有的图并排看一遍：人体质感、背景、高亮色要一致；不一致就重画。

## 已知要重画
- `dead_bug`：画成了仰卧起身，死虫式应是仰卧、背贴地、对侧手脚伸展。
- `chin_tuck`：手里多了一根弹力带，收下巴不需要器械。
