import { env, pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";

// Allow browser cache for offline reuse after first download (PRD Section 8.6)
env.allowLocalModels = false;
env.useBrowserCache = true;

const MODEL_ID = "Xenova/all-MiniLM-L6-v2";

let extractorPromise: Promise<FeatureExtractionPipeline> | null = null;

async function getExtractor(): Promise<FeatureExtractionPipeline> {
  if (!extractorPromise) {
    self.postMessage({ type: "model-status", status: "loading", modelId: MODEL_ID });
    extractorPromise = pipeline("feature-extraction", MODEL_ID, {
      dtype: "q8",
    })
      .then((ext) => {
        self.postMessage({ type: "model-status", status: "ready", modelId: MODEL_ID });
        return ext;
      })
      .catch((err) => {
        extractorPromise = null;
        self.postMessage({
          type: "model-status",
          status: "error",
          modelId: MODEL_ID,
          error: err instanceof Error ? err.message : "Failed to load embedding model",
        });
        throw err;
      });
  }
  return extractorPromise;
}

self.addEventListener("message", async (event: MessageEvent) => {
  const { id, type, texts } = event.data as {
    id: string;
    type: "embed" | "warmup";
    texts?: string[];
  };

  try {
    const extractor = await getExtractor();

    if (type === "warmup") {
      self.postMessage({ id, ok: true, vectors: [] });
      return;
    }

    if (type === "embed" && Array.isArray(texts) && texts.length > 0) {
      const output = await extractor(texts, {
        pooling: "mean",
        normalize: true,
      });

      const dims = output.dims[1];
      const data = output.data as Float32Array;
      const vectors: number[][] = [];

      for (let i = 0; i < texts.length; i++) {
        const start = i * dims;
        vectors.push(Array.from(data.slice(start, start + dims)));
      }

      self.postMessage({ id, ok: true, vectors });
      return;
    }

    self.postMessage({ id, ok: true, vectors: [] });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : "Embedding generation failed",
    });
  }
});
