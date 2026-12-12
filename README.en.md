# FlowLens

**Turn a Word form into a working prototype and uncover missing rules before development.**

[Try it in English](https://hanxiaochi.github.io/FlowLens/?trial=procurement&lang=en) · [Watch 33 seconds](https://hanxiaochi.github.io/FlowLens/inspection-en.mp4) · [Interview exercise](docs/workflow-exercise.md) · [Latest release](https://github.com/hanxiaochi/FlowLens/releases/latest) · [简体中文](README.md)

You ordered ten tablets. Six arrive today. If the inspector approves the delivery, who tracks the other four?

Choose **Start purchase request → Fill example → Submit**. Approve the budget, record the six tablets, then try to register another delivery. The sample allows one receipt per request. Use the discovery worksheet to capture the rule your team needs.

<a href="https://hanxiaochi.github.io/FlowLens/inspection-en.mp4"><img src="docs/images/preview-en.jpg" width="560" alt="Watch a Word inspection form go through review, correction and approval"></a>

## Bring a form to the meeting

1. **Import** a redacted `.docx` and check the suggested field names against the original.
2. **Run a review** as the operator and reviewer. Return the form for changes and check the history.
3. **Open Workflow review** to record decisions, owners and acceptance criteria. Download the notes for your team.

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

[Prototype lab and AI settings](docs/studio.en.md) · [Development](docs/development.md) · [Changelog](CHANGELOG.md) · [Give feedback](https://github.com/hanxiaochi/FlowLens/issues)
