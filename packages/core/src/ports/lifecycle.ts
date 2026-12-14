export interface LifecyclePort {
  isHidden(): boolean;
  subscribeHidden(listener: () => void): () => void;
}
