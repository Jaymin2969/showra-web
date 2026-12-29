# Showra
[Open the studio](https://jaymin2969.github.io/showra-web/) · [Report a problem](https://github.com/Jaymin2969/showra-web/issues/new)

Play the examples or use your own photos to make a short video. The web editor processes files on your device. MP4 export requires browser codec support. [Create a talking presenter](https://jaymin2969.github.io/showra-web/presenter.html) from a portrait of a consenting adult, a product image and a short English script. Inference runs on your device. The speaker appears above the original product image. Only the separate Mac demo shows generated hand motion.

[Narrate a hands-on demo](https://jaymin2969.github.io/showra-web/presenter.html#demo) with a short clip, a matching product photo and up to 15 seconds of English narration (180 characters). Film a consenting adult handling the product in steady light. Choose a clip up to 15 seconds and 80 MB. Use H.264 MP4 for compatibility. The clip plays without its original audio and the original photo appears at the end. No hand movements are synthesized and existing footage is not lip-synced. The product is fitted into the frame without redrawing it. Video encoding and colour conversion can affect fine details and colours. The included headphones footage is an AI example.

The demo voice requires about 40 MB on first load. Enabling the optional animated portrait intro adds about 1.4 seconds before the demonstration and uses the face models. Only use a portrait with permission to animate the speaker saying the script.

Allow about 300 MB for the first talking portrait render and several minutes for processing. Use a recent browser with WebAssembly SIMD, WebGL 2 and WebCodecs. Performance and memory vary by device. GitHub Pages serves the website and models, while pinned runtime libraries load from jsDelivr. The tool has no server-side upload or render service.

[Model credits and license notices](actor/SOURCES.md) · [Speech and dictionary licenses](speech/README.md)

The clips are illustrative concepts. AI-generated product details can differ from the reference. No brand endorsement is implied.

Product reference photos from Unsplash — [headphones](https://images.unsplash.com/photo-1505740420928-5e560c06d30e) and [sneaker](https://images.unsplash.com/photo-1542291026-7eec264c27ff). DM Sans and Instrument Serif are distributed under the licenses in the fonts directory. Third-party browser library notices are included in the studio build.

## Seller tools

[Save a product](publish.html#library) with its original media, product fields, checklist and edited drafts. Choose **Save product** for a named product or turn on **Autosave this product**. Wait for the saved confirmation before closing the tab. Select **New product** for a separate listing. Use **Open** to resume after a reload. Storage is local to this site and browser profile. Keep independent backups. Browser limits and site-data cleanup can remove saved products. See [privacy and deletion](privacy.html#delete).

[Scan a product](publish.html#scanner) from a photo or the current video frame. The first scan downloads about 100 MB. A recent browser with WebAssembly SIMD support is recommended. The model compares a centre crop with a fixed set of candidate labels. Colour estimates can include the background. Verify or skip suggestions before applying them. Only empty fields are filled. [Model credits, license and limitations](scan-assets/README.md).

[Review return-related details](publish.html#returns) for common buyer questions about measurements, materials, fit and package contents. Verify your answers and review the photos yourself. The checklist uses rules and cannot estimate a return rate. Choose English, Hindi or Gujarati for the preview labels and supply your answers in that language. Add the reviewed text to the product details before generating drafts. Review previously edited drafts separately to ensure they reflect the changes.
