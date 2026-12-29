# Browser presenter
Showra adapts the [Ampixa browser driver](https://github.com/Ampixa/talkinghead/tree/7200e67e3522fb4875bd64d3024d58872ad36445/browser) under Apache 2.0, with async Python calls, a CPU path and vertical product composition. See LICENSE and NOTICE. [Weight files](https://huggingface.co/ampixa/talkinghead/tree/4b65dd2b5df7c69264302a086d09dd999f26a185) are unmodified. Runtime packages are loaded from pinned jsDelivr URLs in engine.js and presenter.js. Files selected by visitors are decoded and processed in the browser.

MediaPipe Tasks Vision 1.2.3 ([upstream bundle](https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/vision_bundle.mjs)) is licensed under Apache 2.0. The vendored JavaScript drops usage metrics locally.
