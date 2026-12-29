# Showra product scanner

The scanner runs an unmodified quantized OpenAI CLIP ViT-B/32 vision encoder in a dedicated browser worker. No API key, analytics or image upload is needed. It loads only when requested. The first scan fetches about 100 MB including the shared ONNX Runtime Web binary. Browser cache retention varies.

## Licensing and provenance

- [OpenAI CLIP](https://github.com/openai/CLIP), copyright 2021 OpenAI. [MIT license](LICENSE.txt).
- [Xenova CLIP ONNX conversion](https://huggingface.co/Xenova/clip-vit-base-patch32/tree/6b7c523703ae26e39be4b03774966f8571c7f523), MIT as identified by the repository. The local vision.onnx is the original onnx/vision_model_quantized.onnx from that revision. SHA-256 583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299.
- [ONNX Runtime Web 1.22.0](../speech/README.md) uses the existing [MIT license](../speech/ONNX-LICENSE.txt) and [third-party notices](../speech/ONNX-NOTICES.txt).

## Prompts and limitations

Showra supplies 113 English candidate labels in labels.json. For each lowercase label, encode “a photo of {label}.” and “a product photo of {label}.” with the pinned tokenizer.json, then run each separately through onnx/text_model_quantized.onnx (SHA-256 73baab855d406190da9faa498cfedf65f15cf309f4cc7385b7b032e6d08e5c3a). L2-normalize each 512-dimensional text embedding, sum the pair and L2-normalize again. prompts.bin contains one such vector per label in order as little-endian float32. Precomputing the vectors avoids shipping a second model.

The model compares a centre square crop against these prompts using cosine similarity. Low scores and near ties prompt manual review. Scores are uncalibrated. The set is limited and may miss products or conflate close matches. Colour is estimated separately from visible pixels, discounting background colours. Check all fields before use. No material, brand, dimensions or product properties are verified by the model.
