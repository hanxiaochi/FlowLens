<p align="center">
  <a href="https://hanxiaochi.github.io/FlowLens/"><img src="docs/images/flowlens.svg" width="100%" alt="FlowLens — 从 Word 表格到业务流程"></a>
</p>

<p align="center"><strong>带一张 Word 表来，和业务人员一起把流程走一遍。</strong></p>

<p align="center">
  <a href="https://hanxiaochi.github.io/FlowLens/"><strong>▶ 在线试用</strong></a>　·
  <a href="https://hanxiaochi.github.io/FlowLens/inspection-zh.mp4">33 秒演示</a>　·
  <a href="docs/README.md">使用指南</a>　·
  <a href="https://github.com/hanxiaochi/FlowLens/releases/latest">下载正式版</a>　·
  <a href="README.en.md">English</a>
</p>

**想把现场问题发到工作群？** 打开[整改随手拍](https://hanxiaochi.github.io/FlowLens/card.html)，选一张照片，说一句哪里要改，核对后存成一张图。不用注册，点「看个例子」就能预览。

**现场腾不出手打字？** [试试口述整改记录](https://hanxiaochi.github.io/FlowLens/word.html?example=site)。说一句“三号楼二层，护栏松了两处，张师傅负责，明天整改”，核对五格后复制消息发给同事。不用麦克风也能点样例试填。浏览器或输入法可能联网识别语音，请避开敏感信息。

**只想把 Word 表格发给别人填？** [打开一页表](https://hanxiaochi.github.io/FlowLens/word.html) · [直接试填设备借用单](https://hanxiaochi.github.io/FlowLens/word.html?example=1)

选一份带空白格的 `.docx`，点「设置必填项」，把借用人设为必填、数量设为正整数、归还日期设为日期。下载 HTML 发给同事，断网也能填、退回和打印。每次修改后要下载新副本再传递。

**收回来怎么汇总？** 打开「已收回多份网页？汇总成 Excel」，一次选中收到的 HTML 文件。每份回执一行，默认选中已复核的最新版本。文件未加密，复核记录仅供沟通。

## 订了 10 台，只到 6 台。剩下的 4 台谁跟进？

在[办公采购样例](https://hanxiaochi.github.io/FlowLens/?trial=procurement)里，先订 10 台，验收 6 台，再点**登记下一批**。把第二批 4 台退回修改，看看为什么还有 4 台待验。重新提交并验收，余量才归零。

> **带到评审会上问一句**　如果供应商说剩下 4 台不交了，谁有权结单？

## 从一张表到一份评审稿

| 步骤 | 现场怎么试 | 要弄清楚什么 |
| :--- | :--- | :--- |
| **01　导入** | 从脱敏的 `.docx` 中选表，核对表头和填写区 | 哪些格子必填，谁来填？ |
| **02　试办** | 轮流扮演填报人和审核人，退回一张单据 | 谁能退回，改完交给谁？ |
| **03　交接** | 点「开评审会」，记录结论，下载评审稿 | 谁跟进，怎样才算办完？ |

<p align="center">
  <a href="https://hanxiaochi.github.io/FlowLens/inspection-zh.mp4"><img src="docs/images/preview-zh.jpg" width="52%" alt="观看来料验收表退回复测的操作演示"></a>
  <a href="docs/studio.md"><img src="docs/images/deployment.png" width="43%" alt="在 3D 场景中查看网络、服务器和数据库"></a>
</p>
<p align="center"><a href="https://hanxiaochi.github.io/FlowLens/inspection-zh.mp4">▶ 看一张表如何退回重填</a>　 · 　<a href="docs/studio.md">探索 3D 部署场景 ↗</a></p>

公开演示无需注册，AI 已关闭。表单保存在当前浏览器，清理数据前请导出备份。多人协作需要[部署团队版](docs/team-deployment.md)。

<details>
<summary>观看 3 分钟监理流程演示（v1.3，中文配音）</summary>

https://github.com/user-attachments/assets/38d1eb67-6578-40bb-aacc-599f04eefb60

[章节与文字稿](docs/video-guide.md)

</details>

## 在自己的电脑上运行

安装 [Node.js 24 LTS](https://nodejs.org/)，在仓库目录执行以下命令，然后打开 [127.0.0.1:4173](http://127.0.0.1:4173/)。

```sh
npm ci
npm start
```

[表单指南](docs/forms-guide.md) · [跨表评审](docs/cross-form-review.md) · [代码结构与测试](docs/development.md) · [更新记录](CHANGELOG.md) · [反馈问题](https://github.com/hanxiaochi/FlowLens/issues)
