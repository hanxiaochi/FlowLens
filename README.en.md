<p align="center">
  <a href="https://hanxiaochi.github.io/FlowLens/?trial=procurement&amp;lang=en"><img src="docs/images/flowlens.svg" width="100%" alt="FlowLens — From Word forms to working prototypes"></a>
</p>

<p align="center"><strong>Turn a Word form into a prototype your team can try together.</strong></p>

<p align="center">
  <a href="https://hanxiaochi.github.io/FlowLens/?trial=procurement&amp;lang=en"><strong>▶ Try the demo</strong></a>　·
  <a href="https://hanxiaochi.github.io/FlowLens/inspection-en.mp4">33-second video</a>　·
  <a href="docs/workflow-exercise.md">Field exercise</a>　·
  <a href="https://github.com/hanxiaochi/FlowLens/releases/latest">Latest release</a>　·
  <a href="README.md">简体中文</a>
</p>

## Ten ordered. Six delivered. Who tracks the other four?

In the [procurement demo](https://hanxiaochi.github.io/FlowLens/?trial=procurement&lang=en), choose **Start purchase request → Fill example → Submit**. Approve the budget and accept six tablets. Try to log another delivery. The same receipt reopens because the sample allows only one per request.

> **Ask the team**　Can we close this inspection while keeping the purchase request open?

## From a form to a review

| Step | Try it together | Ask the process owner |
| :--- | :--- | :--- |
| **01　Import** | Open a redacted `.docx` and check the detected fields. | Who fills in each required field? |
| **02　Review** | Switch roles and return a form for changes. | Who gets it back after a correction? |
| **03　Handoff** | Open **Workflow review** and download the notes. | Who follows up and what counts as done? |

<p align="center">
  <a href="https://hanxiaochi.github.io/FlowLens/inspection-en.mp4"><img src="docs/images/preview-en.jpg" width="52%" alt="Watch the Word inspection and return workflow"></a>
  <a href="docs/studio.en.md"><img src="docs/images/deployment.png" width="43%" alt="Explore the network, server and database in 3D"></a>
</p>
<p align="center"><a href="https://hanxiaochi.github.io/FlowLens/inspection-en.mp4">▶ Watch a form return for changes</a>　 · 　<a href="docs/studio.en.md">Explore 3D deployment ↗</a></p>

No account or model key is needed. Public AI generation is off. Forms stay in this browser, so export important work before clearing site data. The full design studio and [team deployment guide](docs/team-deployment.md) are in Chinese.

<a id="watch-the-walkthrough"></a>
<details>
<summary>Watch the walkthrough · Construction supervision, v1.3 (3 minutes)</summary>

https://github.com/user-attachments/assets/3a3c4347-98a1-4a2f-bd33-750183186221

[Chapters and transcript](docs/video-guide.en.md)

</details>

## Run locally

Install [Node.js 24 LTS](https://nodejs.org/), run the following in the repository, then open [127.0.0.1:4173](http://127.0.0.1:4173/).

```sh
npm ci
npm start
```

[Trace a copied value](docs/workflow-exercise.md#trace-a-copied-value) · [Documentation](docs/README.md) · [Development](docs/development.md) · [Changelog](CHANGELOG.md) · [Give feedback](https://github.com/hanxiaochi/FlowLens/issues)
