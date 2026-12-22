type Listener = (reachable: boolean) => void;

class ConnectionMonitor {
  private reachable = true;
  private listeners = new Set<Listener>();

  get isReachable(): boolean {
    return this.reachable;
  }

  reportReachable(): void {
    if (!this.reachable) {
      this.reachable = true;
      this.emit();
    }
  }

  reportUnreachable(): void {
    if (this.reachable) {
      this.reachable = false;
      this.emit();
    }
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.reachable);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      try {
        listener(this.reachable);
      } catch {
        // Ignore subscriber errors
      }
    }
  }
}

export const connection = new ConnectionMonitor();
export default connection;
