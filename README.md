# FlowLens

**把 Word 表格变成能试办的流程，和业务人员一起找出没说清的规则。**

[在线试用](https://hanxiaochi.github.io/FlowLens/) · [看 33 秒演示](https://hanxiaochi.github.io/FlowLens/inspection-zh.mp4) · [使用指南](docs/README.md) · [下载正式版](https://github.com/hanxiaochi/FlowLens/releases/latest) · [English](README.en.md)

采购了 10 台设备，今天只到 6 台。验收人点了「通过」，剩下的 4 台谁跟进？

打开[办公采购样例](https://hanxiaochi.github.io/FlowLens/?trial=procurement)，从申请走到收货，再试着登记第二次到货。样例只支持一次收货。把你们实际的处理办法写进需求工作单，带给开发团队。

<a href="https://hanxiaochi.github.io/FlowLens/inspection-zh.mp4"><img src="docs/images/preview-zh.jpg" width="560" alt="点击观看 Word 来料验收表的导入、退回、复测与归档"></a>

## 带自己的表开评审会

1. **导入**一张脱敏的 `.docx`，核对表头、填写区和必填项。
2. **试办**一张单据，切换角色，看看谁能审批、退回后交给谁。
3. **开评审会**，把待确认问题、负责人和验收依据写进可下载的评审稿。

公开演示无需注册，AI 已关闭。表单保存在当前浏览器，清理数据前请导出备份。多人协作需要[部署团队版](docs/team-deployment.md)。

<details>
<summary>观看 3 分钟监理流程演示（v1.3，中文配音）</summary>

https://github.com/user-attachments/assets/38d1eb67-6578-40bb-aacc-599f04eefb60

[章节与文字稿](docs/video-guide.md)

</details>

## 本地运行

安装 [Node.js 24 LTS](https://nodejs.org/)，在仓库目录执行以下命令，然后打开 [127.0.0.1:4173](http://127.0.0.1:4173/)。

```sh
npm ci
npm start
```

[原型与 AI 设置](docs/studio.md) · [代码结构与测试](docs/development.md) · [更新记录](CHANGELOG.md) · [反馈问题](https://github.com/hanxiaochi/FlowLens/issues)
