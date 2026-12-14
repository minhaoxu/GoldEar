import {
  createStatisticsRequestCoordinator,
  selectStatisticsKind,
  type StatisticsPageModel,
} from "../../view-models/statistics";
import { getWechatServices, type WechatServices } from "../../runtime/services";
import type { DatasetEvent, PageInstance } from "../../types/page";

type SelectedStatistics = ReturnType<typeof selectStatisticsKind>;
type StatisticsData = SelectedStatistics & {
  loading: boolean;
  resetting: boolean;
  error: string;
};

let services: WechatServices | null = null;
let model: StatisticsPageModel | null = null;
let requests: ReturnType<typeof createStatisticsRequestCoordinator> | null = null;

function emptySelected(): SelectedStatistics {
  return {
    selectedKind: "scale-degree",
    selectedTitle: "调内音级",
    savedAttemptCount: 0,
    emptyMessage: "完成一次训练后将在这里看到趋势",
    points: [],
  };
}

async function load(page: PageInstance<StatisticsData>, preserveVisible: boolean): Promise<void> {
  page.setData({ loading: true, error: "" });
  if (!preserveVisible) page.setData(emptySelected());
  try {
    services = services ?? await getWechatServices();
    requests = requests ?? createStatisticsRequestCoordinator(services.repository);
    const next = await requests.load();
    if (!next) return;
    model = next;
    page.setData(selectStatisticsKind(model, page.data.selectedKind));
  } catch {
    page.setData({ error: "无法读取已保存记录，请重试。" });
  } finally {
    page.setData({ loading: false });
  }
}

function confirmReset(): Promise<boolean> {
  return new Promise((resolve) => {
    wx.showModal({
      title: "确认重置统计数据",
      content: "此操作会删除全部题型的已保存训练统计，且无法恢复。",
      confirmText: "确认删除",
      confirmColor: "#9b3024",
      success: ({ confirm }) => resolve(confirm),
      fail: () => resolve(false),
    });
  });
}

Page({
  data: {
    ...emptySelected(),
    loading: true,
    resetting: false,
    error: "",
  },
  onShow(this: PageInstance<StatisticsData>) {
    void load(this, true);
  },
  onHide() {
    requests?.invalidate();
  },
  selectKind(this: PageInstance<StatisticsData>, event: DatasetEvent) {
    const kind = event.currentTarget.dataset.kind;
    if (!model || (kind !== "scale-degree" && kind !== "interval")) return;
    this.setData(selectStatisticsKind(model, kind));
  },
  retry(this: PageInstance<StatisticsData>) {
    void load(this, false);
  },
  async reset(this: PageInstance<StatisticsData>) {
    if (!services || this.data.resetting) return;
    services.appStore.setConfirmationOpen(true);
    const confirmed = await confirmReset();
    services.appStore.setConfirmationOpen(false);
    if (!confirmed) return;
    this.setData({ resetting: true, loading: true, error: "" });
    services.appStore.setOperationBusy(true);
    try {
      requests = requests ?? createStatisticsRequestCoordinator(services.repository);
      const next = await requests.reset();
      if (!next) return;
      model = next;
      this.setData(selectStatisticsKind(model, this.data.selectedKind));
    } catch {
      this.setData({ error: "重置失败，现有统计数据未删除，请重试。" });
    } finally {
      services.appStore.setOperationBusy(false);
      this.setData({ resetting: false, loading: false });
    }
  },
});
