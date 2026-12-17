import { createTabSwitch } from "../platform/navigation/tab-bar";
import type { DatasetEvent } from "../types/page";

const items = [
  { text: "训练", pagePath: "/pages/home/home" },
  { text: "统计", pagePath: "/pages/statistics/statistics" },
  { text: "设置", pagePath: "/pages/settings/settings" },
] as const;

type CustomTabBarComponent = {
  data: Readonly<{
    selected: number;
  }>;
  setData(update: Readonly<{ selected: number }>): void;
};

Component({
  data: {
    selected: 0,
    items,
  },
  methods: {
    switchTab(this: CustomTabBarComponent, event: DatasetEvent) {
      const next = Number(event.currentTarget.dataset.index);
      const item = items[next];
      if (!item) return;
      createTabSwitch(wx, (selected) => this.setData({ selected }))(
        this.data.selected,
        next,
        item.pagePath,
      );
    },
  },
});
