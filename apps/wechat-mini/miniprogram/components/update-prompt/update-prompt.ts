Component({
  properties: {
    available: { type: Boolean, value: false },
    requested: { type: Boolean, value: false },
    disabled: { type: Boolean, value: false }
  },
  methods: {
    applyUpdate(this: { triggerEvent(name: string): void }) {
      this.triggerEvent("apply");
    }
  }
});
