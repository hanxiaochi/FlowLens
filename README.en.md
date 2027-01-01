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

**Need a picture for the crew chat?** [Try the Chinese site card](https://hanxiaochi.github.io/FlowLens/card.html). Add a photo and a short note, check the details, then save a JPEG. The page processes photos locally. Speech recognition may use your browser’s online service.

**On site?** [Try a voice report](https://hanxiaochi.github.io/FlowLens/word.html?lang=en&example=site). Say the field names and values, check the suggestions and copy a message for your crew. You can also try the example without a microphone. Your browser or keyboard may process speech online. Avoid sensitive details.

**Just need a fillable file?** [Word to offline form](https://hanxiaochi.github.io/FlowLens/word.html?lang=en) · [Try an equipment loan form](https://hanxiaochi.github.io/FlowLens/word.html?lang=en&example=1)

Choose a .docx with empty table cells. Select **Set required fields** to require a name, check that quantities are positive integers or validate dates. Download the HTML file to fill, review and print offline. Send a fresh copy after each edit.

**Got a folder of replies?** Open **Collect returned forms in Excel** and select the HTML files together. Each selected response gets one row. Only the latest reviewed copies are preselected. Files are unencrypted and review history does not verify identity.

## Ten ordered. Six delivered. Who tracks the other four?

In the [procurement demo](https://hanxiaochi.github.io/FlowLens/?trial=procurement&lang=en), choose **Start purchase request → Fill example → Submit**. Approve the budget and accept six tablets. Choose **Record next delivery** and return the second receipt for changes. Four stay outstanding until you approve the corrected receipt.

> **Ask the team**　If the supplier cancels the last four, who can close the order?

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
