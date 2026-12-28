# YouTube Plug 3.2.0

一个 Tampermonkey 脚本，合并评论工具 2.9.1 和转写文稿提取器 2.1.0，并加入会员表情原图预览。

## 安装

安装 Tampermonkey 后，点击 [安装或更新 YouTube Plug](https://raw.githubusercontent.com/Marica7731/YouTube-Plug/refs/heads/main/YouTube-Plug.user.js)，在油猴页面确认后刷新 YouTube。

从 3.0.0 或 3.1.0 升级时需要先点击一次上面的链接，覆盖同名脚本。请保留已有安装和设置。开启油猴的脚本更新检查后，后续版本会按油猴的检查周期获取，也可在管理面板手动检查更新。原先独立的评论和转写脚本请停用。

维护者发布时递增 `@version` 并将测试通过的脚本推送到 `main`。检查和下载都使用同一个公开的脚本 URL，GitHub Release 附件仅用于存档。

## 使用

- 在频道「加入」弹窗、会员权益页、评论、直播聊天或表情选择器中悬停会员徽章或自定义表情，预览下方有两个按钮。「地址」复制原图网址，「图片」复制原始分辨率的 PNG 图片，可直接粘贴到支持图片的应用。非 PNG 图片会转换为静态 PNG。首次使用时请允许油猴访问对应图片域名（yt3.googleusercontent.com 或 yt3.ggpht.com）。浏览器拒绝写入时按钮会提示复制失败。移开鼠标、滚动或按 Esc 关闭。
- 评论上的「复制」复制纯文本，Shift + 点击复制评论 HTML。时间轴评论按时间点数量前置。歌单支持复制纯歌单、复制带时间版与点击时间跳转。按 yt-comment-automation 的歌轴规则和 daily-song-list 解析用例处理起止时间、数字歌名、序号、重复项与非歌曲行。缺失歌手的条目可能被跳过，复制前请核对。
- 「AI整理」先打开可编辑的原文和本地结果。仅主动请求时向所配置的 OpenAI 兼容地址发送整理内容。自定义服务需要 @connect *，只填写可信服务地址。API Key 保存在油猴存储，切换地址须重新填写，输入单个减号并保存可清除。
- 视频页使用「字幕」查看、重新提取、复制或下载 TXT。「复制给 GPT」把元信息、提示词与转写放入剪贴板。字幕通过当前页面的 YouTube 原生 get_panel 按需读取，部分视频没有可用字幕。脚本不会自动发送到 GPT、发表评论或购买会员。

## 测试

安装 Node.js、Chrome 与 playwright-core 后，运行 `node --check YouTube-Plug.user.js` 和 `node test.cjs`。默认用模拟页面及接口，设置环境变量 LIVE=1 时另用 curl.exe 获取示例缩略图和原图供 Chrome 解码。测试用的 GM 接口为替身。
