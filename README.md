# Focus

简体中文开源趋势与科技周刊。首屏可切换焦点，榜单支持搜索、领域、语言和最低总星数筛选，资讯详情链接到原始出处。实时版与固定周刊独立保存，时间采用北京时间。

## 开发

Node.js 24。运行 npm ci、npm run dev，在浏览器查看本地页面。没有配置数据源时使用明确标注的示例数据。npm run typecheck、npm run build 以及 node --test tests/trending.test.cjs 用于检查客户端和旧版采集适配器。

## 实时数据与周刊

Linux 环境需要 Python 3.12、beautifulsoup4 和 curl。在项目根目录运行以下命令。采集器和页面应使用同一数据目录，页面只需读权限。密钥仅交给独立采集进程。

~~~sh
export SIGNAL_DIR="$HOME/focus-data"
python3 -B -m unittest discover -s tests
python3 ops/edition.py
npm run dev
~~~

- 每 3 小时采集 GitHub Trending 和 GitHub API 近七日新建项目。前者按周新增星数，后者按总星数。Trending 持续不可用时优先保留上次数据，满一天后可切换至新建项目，页面分别标注统计口径。
- 每 6 小时聚合多家公开 RSS。抽取标题和摘要，按主题和相似度筛选。可选 DEEPSEEK_API_KEY 仅用于公开条目的中文整理及排序，每六小时窗口最多发起一次，失败保留来源内容。请核对原文。
- 08:00 从最新有效资讯生成早报。周一 09:00 固定一份当期快照，文件名为该周周一。错过后会补发，已有期次不改写。浏览器每五分钟检查实时数据。
- ops/systemd 提供 Linux 系统服务和定时器。创建低权限账号 focus-feed，安装脚本为 /opt/focus/edition.py，创建仅 root 可读的 /etc/focus.env（没有 Key 时可留空），启用 focus-update.timer。挂载 /var/lib/focus 为只读目录供网页读取。定时器每 15 分钟检查一次，按到期时段处理。用 journalctl -u focus-update.service 检查失败，数据目录中的 alert.json 记录异常来源。没有设置外部消息通知。
- 服务端通过临时文件原子替换与排他锁保护快照。升级前备份整个数据目录，勿将其提交到仓库。部署时只将读接口交给浏览器。
- 保留旧版 PostgreSQL 读取与受密钥保护的发布接口供兼容使用。设置 SIGNAL_DIR 时优先读取快照。新定时任务无需 PostgreSQL，也不使用旧接口。

## 容器

在仓库根目录运行 docker build -t focus:local . 。运行时监听容器内 3000，配合只读数据卷和反向代理使用。不要对外暴露管理端口。生产使用的独立定时器不包含在镜像中。

## 交互与浏览器回归

手机可左右滑动首屏切换焦点。切换周刊时继续显示上一次成功打开的内容，加载失败可直接重试。当前标签页最多暂存六期，五分钟后重新检查，后台标签页恢复可见时也会检查。图形在支持的浏览器中由 Web Worker 绘制，关闭动态效果后仍可手动切换。

运行本地生产构建后，可在装有 Python Playwright 和 Chromium 的环境执行 `python3 tests/browser_check.py 3000`。端口按实际情况填写。脚本拦截周刊接口并使用合成数据，检查桌面与手机宽度的榜单展开、搜索、焦点切换、详情关闭、失败重试和历史缓存。

## 首页与新闻

- 首页展示五条焦点和五项精选，支持触摸切换、悬停暂停、4.5 秒自动轮播和减少动态效果。每周发现随周刊固定。封面优先使用项目截图、来源明确的报道图片和主题摄影，加载失败时使用站内插画。
- 榜单按周新增星数或新仓库总星数展示。星数条相对于当前结果的第一名，曲线需同一项目至少有三天的真实总星数记录。采集器在 stars.json 中保留最多七个观测日。未生成中文用途时保留原项目说明。
- 科技、金融分别按国内外 1∶1 配对。目标是 12 条科技、8 条金融、早报 6 条。来源不足时减少配对数，无法形成至少三对时保留上轮快照。依据新闻主题和来源自动分类，可能有偏差。往期快照不改写。
- 采集端安装 Pillow，将 ops/pictures.py 与 edition.py 放在同一目录。配置 SIGNAL_DIR 后用采集用户运行 python3 ops/pictures.py 初始化图片缓存。若上游不可访问，可以在脚本同级 shots/ 和 assets/ 目录提供已核对的素材与许可文件。项目图按明确的仓库与文件清单收录。新增项目应先核对图片和许可，再更新 REPOS。缺少配图时沿用插画。
- 图片在本地转为 WebP，通过只读路由提供。每轮自动匹配主题图，按已检查来源选择 NASA 的署名图片。Unsplash 摄影是主题示意，不代表特定事件的实况或行情，详情展示来源。许可说明见 [Unsplash](https://unsplash.com/license) 和 [NASA](https://www.nasa.gov/nasa-brand-center/images-and-media/)。仓库不包含照片、截图、运行快照和凭据。
