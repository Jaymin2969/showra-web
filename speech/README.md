# Showra browser speech

Import `speak` from `./speech/index.js` in a module. Call `await speak(englishLine, status => ...)` to receive an audio/wav Blob containing 24,000 Hz mono PCM16. A short line of roughly 7–12 words works best. Speed varies with punctuation and pronunciation. Measure the returned WAV duration before setting a video timeline. Listen for unfamiliar product names or ambiguous words and spell them phonetically if needed.

All synthesis runs in a disposable module worker using single-threaded WebAssembly SIMD. Serve this directory intact over HTTP or HTTPS, including under a project subpath. The worker loads same-origin static assets (about 39 MB initially) and releases its memory after generating the audio. It never sends the script to a server. No GPU, API credentials or account are required. Loading from file URLs is unsupported. A browser or hosting policy blocking workers or WebAssembly will prevent speech synthesis.

## Sources and notices

- [KittenML KittenTTS Nano 0.8 int8](https://huggingface.co/KittenML/kitten-tts-nano-0.8-int8/tree/84781d74e29ee25217551556398b42f80593a813) under [Apache 2.0](APACHE-2.0.txt). The ONNX weights are unchanged. SHA-256 `f7b0afcbee92870b32b8e0276d855b954dc25470c9f051b376ac7eee537c76fc`. The original voices.npz SHA-256 is `8aa7cee235abb0739cb51e6559685f65a4dacd95568833d05699b1633f519b3f`. Showra extracted its Bella voice (expr-voice-2-f) as bella.bin, 400 × 256 little-endian float32 values, and omitted all other voices. The token vocabulary and input format follow KittenML's [legacy inference implementation](https://github.com/KittenML/KittenTTS/blob/main/kittenml/kittentts_legacy/onnx_model.py).
- [ONNX Runtime Web 1.22.0](https://www.npmjs.com/package/onnxruntime-web/v/1.22.0) by Microsoft. See [MIT license](ONNX-LICENSE.txt) and [third-party notices](ONNX-NOTICES.txt). Runtime ESM files use the .js extension for static hosting. The WASM file is unchanged.
- [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict/tree/74790861f652b15e4ac49015a90074ad62a27690) under its [redistribution terms](CMUDICT-LICENSE.txt). Showra converts the first pronunciation of English words to IPA with `python3 dictionary.py < cmudict.dict > dictionary.json`.
- [phonemize 2.0.1](https://www.npmjs.com/package/phonemize/v/2.0.1) by Hans under the [MIT license](PHONEMIZE-LICENSE.txt). english.js bundles its English rules and number expansion with esbuild. Showra omitted the unused anyascii.json and en/exceptions.json tables by replacing them with empty objects before bundling. The CMU dictionary takes priority over rule-based predictions.

## Test

Run `node test.cjs` with Playwright and Chrome installed. The test serves local files on a random loopback port, launches mobile-emulated Chrome at 390 px with the GPU disabled, and checks a real utterance's WAV header and waveform. Set WAV to a file path to save the sample. This tests speech synthesis, independent of the presenter animation.
