import {
  readNavigationMetrics,
  type NavigationMetrics,
} from "../../view-models/navigation";

type NavigationComponent = {
  data: Readonly<{
    delegateBack: boolean;
  }>;
  setData(update: NavigationMetrics): void;
  triggerEvent(name: string): void;
};

Component({
  properties: {
    title: { type: String, value: "" },
    showBack: { type: Boolean, value: false },
    delegateBack: { type: Boolean, value: false },
  },
  data: {
    statusBarHeight: 20,
    navigationRowHeight: 44,
    titleSidePadding: 56,
  },
  lifetimes: {
    attached(this: NavigationComponent) {
      this.setData(readNavigationMetrics(wx));
    },
  },
  methods: {
    tapBack(this: NavigationComponent) {
      if (this.data.delegateBack) {
        this.triggerEvent("back");
        return;
      }
      wx.navigateBack();
    },
  },
});
