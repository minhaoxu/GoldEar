import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ExerciseKind } from "../session/types";
import type { StatisticsScreenProps } from "./StatisticsScreen";
import { StatisticsScreen } from "./StatisticsScreen";
import { afterEach, expect, it, vi } from "vitest";

const emptyStats = (exerciseKind: ExerciseKind) => ({
  exerciseKind,
  savedAttemptCount: 0,
  points: [],
} as const);

function baseProps(overrides: Partial<StatisticsScreenProps> = {}): StatisticsScreenProps {
  return {
    statsByKind: {
      "scale-degree": emptyStats("scale-degree"),
      interval: emptyStats("interval"),
    },
    loading: false,
    resetting: false,
    error: "",
    onRetry: vi.fn(),
    onReset: vi.fn().mockResolvedValue(undefined),
    onModalOpenChange: vi.fn(),
    ...overrides,
  };
}

function propsWithTenIntervalPoints(): StatisticsScreenProps {
  return baseProps({
    statsByKind: {
      "scale-degree": emptyStats("scale-degree"),
      interval: {
        exerciseKind: "interval",
        savedAttemptCount: 100,
        points: Array.from({ length: 10 }, (_, index) => ({
          sessionId: `interval-${index}`,
          completedAt: 1_730_000_000_000 + index * 60_000,
          questionCount: 10,
          correctCount: index === 9 ? 8 : index,
          score: (index === 9 ? 8 : index) / 10,
        })),
      },
    },
  });
}

function propsWithTwoScaleDegreePoints(): StatisticsScreenProps {
  return baseProps({
    statsByKind: {
      "scale-degree": {
        exerciseKind: "scale-degree",
        savedAttemptCount: 20,
        points: [
          {
            sessionId: "scale-0",
            completedAt: 1_730_000_000_000,
            questionCount: 10,
            correctCount: 0,
            score: 0,
          },
          {
            sessionId: "scale-1",
            completedAt: 1_730_000_060_000,
            questionCount: 10,
            correctCount: 10,
            score: 1,
          },
        ],
      },
      interval: emptyStats("interval"),
    },
  });
}

function propsWithSingleScaleDegreePoint(): StatisticsScreenProps {
  return baseProps({
    statsByKind: {
      "scale-degree": {
        exerciseKind: "scale-degree",
        savedAttemptCount: 10,
        points: [
          {
            sessionId: "scale-only",
            completedAt: 1_730_000_000_000,
            questionCount: 10,
            correctCount: 6,
            score: 0.6,
          },
        ],
      },
      interval: emptyStats("interval"),
    },
  });
}

function propsWithMixedScaleDegreeQuestionCounts(): StatisticsScreenProps {
  return baseProps({
    statsByKind: {
      "scale-degree": {
        exerciseKind: "scale-degree",
        savedAttemptCount: 80,
        points: [
          {
            sessionId: "scale-10",
            completedAt: 1_730_000_000_000,
            questionCount: 10,
            correctCount: 8,
            score: 0.8,
          },
          {
            sessionId: "scale-20",
            completedAt: 1_730_000_060_000,
            questionCount: 20,
            correctCount: 11,
            score: 0.55,
          },
          {
            sessionId: "scale-50",
            completedAt: 1_730_000_120_000,
            questionCount: 50,
            correctCount: 41,
            score: 0.82,
          },
        ],
      },
      interval: emptyStats("interval"),
    },
  });
}

function propsWithBothKinds(): StatisticsScreenProps {
  return baseProps({
    statsByKind: {
      "scale-degree": {
        exerciseKind: "scale-degree",
        savedAttemptCount: 20,
        points: [
          {
            sessionId: "scale-a",
            completedAt: 1_730_000_000_000,
            questionCount: 10,
            correctCount: 4,
            score: 0.4,
          },
          {
            sessionId: "scale-b",
            completedAt: 1_730_000_060_000,
            questionCount: 10,
            correctCount: 7,
            score: 0.7,
          },
        ],
      },
      interval: {
        exerciseKind: "interval",
        savedAttemptCount: 30,
        points: [
          {
            sessionId: "interval-a",
            completedAt: 1_730_000_120_000,
            questionCount: 10,
            correctCount: 3,
            score: 0.3,
          },
        ],
      },
    },
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(res => {
    resolve = res;
  });
  return { promise, resolve };
}

afterEach(cleanup);

it("shows a loading state before statistics are ready", () => {
  render(<StatisticsScreen {...baseProps({ loading: true, statsByKind: null })} />);

  expect(screen.getByText("正在加载统计数据…")).toBeVisible();
  expect(screen.queryByRole("img")).toBeNull();
});

it("shows a read error with retry when statistics cannot be loaded", async () => {
  const onRetry = vi.fn();

  render(
    <StatisticsScreen
      {...baseProps({ statsByKind: null, error: "无法读取已保存记录，请重试。", onRetry })}
    />,
  );

  expect(screen.getByRole("alert")).toHaveTextContent("无法读取已保存记录，请重试。");
  await userEvent.click(screen.getByRole("button", { name: "重试读取统计" }));
  expect(onRetry).toHaveBeenCalledOnce();
});

it("shows an empty state for the default scale-degree selection", () => {
  render(<StatisticsScreen {...baseProps()} />);

  expect(screen.getByRole("button", { name: "调内音级" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText("已保存题数：0")).toBeVisible();
  expect(screen.getByText("完成一次训练后将在这里看到趋势")).toBeVisible();
});

it("shows the same ten interval scores in the SVG and text list", async () => {
  render(<StatisticsScreen {...propsWithTenIntervalPoints()} />);

  await userEvent.click(screen.getByRole("button", { name: "音程" }));
  expect(screen.getByRole("img", { name: "音程最近10次完整训练得分趋势" }))
    .toHaveAttribute("data-point-count", "10");
  expect(screen.getAllByRole("listitem")).toHaveLength(10);
  expect(screen.getAllByText(/8\/10 · 80%/)).toHaveLength(2);
});

it("renders a single-point trend with one circle and no polyline", () => {
  const { container } = render(<StatisticsScreen {...propsWithSingleScaleDegreePoint()} />);
  const circles = [...container.querySelectorAll("circle")];

  expect(screen.getByRole("img", { name: "调内音级最近1次完整训练得分趋势" }))
    .toHaveAttribute("data-point-count", "1");
  expect(container.querySelector("polyline")).toBeNull();
  expect(circles).toHaveLength(1);
  expect(circles.map(circle => [circle.getAttribute("cx"), circle.getAttribute("cy")]))
    .toEqual([["164", "64.8"]]);
});

it("maps 0% and 100% scores to the view-box bounds", () => {
  const { container } = render(<StatisticsScreen {...propsWithTwoScaleDegreePoints()} />);
  const circles = [...container.querySelectorAll("circle")];

  expect(screen.getByRole("img", { name: "调内音级最近2次完整训练得分趋势" }))
    .toHaveAttribute("data-point-count", "2");
  expect(circles.map(circle => [circle.getAttribute("cx"), circle.getAttribute("cy")]))
    .toEqual([["24", "132"], ["304", "20"]]);
  expect(container.querySelector("polyline"))
    .toHaveAttribute("points", "24,132 304,20");
});

it("keeps mixed 10 20 and 50 question sessions in one selected type list", () => {
  render(<StatisticsScreen {...propsWithMixedScaleDegreeQuestionCounts()} />);

  expect(screen.getByRole("img", { name: "调内音级最近3次完整训练得分趋势" }))
    .toHaveAttribute("data-point-count", "3");
  expect(screen.getAllByRole("listitem")).toHaveLength(3);
  expect(screen.getByText("8/10 · 80%")).toBeVisible();
  expect(screen.getByText("11/20 · 55%")).toBeVisible();
  expect(screen.getByText("41/50 · 82%")).toBeVisible();
});

it("switches between scale-degree and interval trends", async () => {
  render(<StatisticsScreen {...propsWithBothKinds()} />);

  expect(screen.getByRole("img", { name: "调内音级最近2次完整训练得分趋势" })).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "音程" }));
  expect(screen.getByRole("img", { name: "音程最近1次完整训练得分趋势" })).toBeVisible();
  expect(screen.getByText(/3\/10 · 30%/)).toBeVisible();
});

it("keeps a kind-specific empty state when the other type still has recent points", async () => {
  render(<StatisticsScreen {...baseProps({
    statsByKind: {
      "scale-degree": emptyStats("scale-degree"),
      interval: {
        exerciseKind: "interval",
        savedAttemptCount: 10,
        points: [{
          sessionId: "interval-only",
          completedAt: 1_730_000_120_000,
          questionCount: 10,
          correctCount: 6,
          score: 0.6,
        }],
      },
    },
  })} />);

  expect(screen.getByText("最近还没有完成的调内音级训练记录")).toBeVisible();
  expect(screen.queryByText("完成一次训练后将在这里看到趋势")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "音程" }));
  expect(screen.getByRole("img", { name: "音程最近1次完整训练得分趋势" })).toBeVisible();
});

it("requires confirmation before resetting all statistics", async () => {
  const onReset = vi.fn().mockResolvedValue(undefined);

  render(<StatisticsScreen {...baseProps()} onReset={onReset} />);
  await userEvent.click(screen.getByRole("button", { name: "重置统计数据" }));
  expect(onReset).not.toHaveBeenCalled();
  expect(screen.getByRole("dialog", { name: "确认重置统计数据" })).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "取消" }));
  expect(onReset).not.toHaveBeenCalled();
});

it("reports modal lifecycle and clears open state when unmounted", async () => {
  const onModalOpenChange = vi.fn();
  const { unmount } = render(
    <StatisticsScreen {...baseProps({ onModalOpenChange })} />,
  );

  await waitFor(() => expect(onModalOpenChange).toHaveBeenLastCalledWith(false));
  await userEvent.click(screen.getByRole("button", { name: "重置统计数据" }));
  await waitFor(() => expect(onModalOpenChange).toHaveBeenLastCalledWith(true));

  unmount();
  expect(onModalOpenChange).toHaveBeenLastCalledWith(false);
});

it("opens from the keyboard with safe initial focus and restores focus after cancel or Escape", async () => {
  const user = userEvent.setup();
  render(<StatisticsScreen {...baseProps()} />);
  const opener = screen.getByRole("button", { name: "重置统计数据" });

  opener.focus();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("button", { name: "取消" })).toHaveFocus();
  await user.click(screen.getByRole("button", { name: "取消" }));
  expect(screen.queryByRole("dialog", { name: "确认重置统计数据" })).not.toBeInTheDocument();
  expect(opener).toHaveFocus();

  await user.keyboard("{Enter}");
  expect(screen.getByRole("button", { name: "取消" })).toHaveFocus();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog", { name: "确认重置统计数据" })).not.toBeInTheDocument();
  expect(opener).toHaveFocus();
});

it("contains forward and backward Tab navigation inside the reset dialog", async () => {
  const user = userEvent.setup();
  render(<StatisticsScreen {...baseProps()} />);

  await user.click(screen.getByRole("button", { name: "重置统计数据" }));
  const cancel = screen.getByRole("button", { name: "取消" });
  const confirm = screen.getByRole("button", { name: "确认删除全部统计" });
  expect(cancel).toHaveFocus();

  await user.tab({ shift: true });
  expect(confirm).toHaveFocus();
  await user.tab();
  expect(cancel).toHaveFocus();
});

it("keeps reset failure alert contextual to the open dialog", async () => {
  const onReset = vi.fn().mockRejectedValue(new Error("reset-failed"));
  const { rerender } = render(<StatisticsScreen {...baseProps()} onReset={onReset} />);

  await userEvent.click(screen.getByRole("button", { name: "重置统计数据" }));
  await userEvent.click(screen.getByRole("button", { name: "确认删除全部统计" }));
  await waitFor(() => expect(onReset).toHaveBeenCalledOnce());
  rerender(<StatisticsScreen {...baseProps()} error="重置失败，现有统计数据未删除，请重试。" onReset={onReset} />);

  const dialog = screen.getByRole("dialog", { name: "确认重置统计数据" });
  expect(within(dialog).getByRole("alert")).toHaveTextContent("重置失败，现有统计数据未删除，请重试。");
  expect(screen.getAllByRole("alert")).toHaveLength(1);
});

it("does not close the dialog with Escape while reset submission is pending", async () => {
  const user = userEvent.setup();
  const pending = deferred<void>();
  const onReset = vi.fn(() => pending.promise);
  render(<StatisticsScreen {...baseProps()} onReset={onReset} />);

  await user.click(screen.getByRole("button", { name: "重置统计数据" }));
  await user.click(screen.getByRole("button", { name: "确认删除全部统计" }));
  await waitFor(() => expect(onReset).toHaveBeenCalledOnce());
  expect(screen.getByRole("button", { name: "取消" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "确认删除全部统计" })).toBeDisabled();
  await user.keyboard("{Escape}");
  expect(screen.getByRole("dialog", { name: "确认重置统计数据" })).toBeVisible();
  pending.resolve();
});

it("closes after a successful reset and restores focus when the opener remains", async () => {
  const onReset = vi.fn().mockResolvedValue(undefined);
  render(<StatisticsScreen {...baseProps()} onReset={onReset} />);
  const opener = screen.getByRole("button", { name: "重置统计数据" });

  await userEvent.click(opener);
  await userEvent.click(screen.getByRole("button", { name: "确认删除全部统计" }));

  await waitFor(() => expect(screen.queryByRole("dialog", { name: "确认重置统计数据" })).not.toBeInTheDocument());
  expect(opener).toHaveFocus();
});

it("submits one reset and disables duplicate confirmation", async () => {
  const pending = deferred<void>();
  const onReset = vi.fn(() => pending.promise);
  const { rerender } = render(
    <StatisticsScreen {...baseProps()} resetting={false} onReset={onReset} />,
  );

  await userEvent.click(screen.getByRole("button", { name: "重置统计数据" }));
  const confirm = screen.getByRole("button", { name: "确认删除全部统计" });
  const submission = userEvent.click(confirm);
  await waitFor(() => expect(onReset).toHaveBeenCalledOnce());
  rerender(<StatisticsScreen {...baseProps()} resetting onReset={onReset} />);
  expect(screen.getByRole("button", { name: "确认删除全部统计" })).toBeDisabled();
  pending.resolve();
  await submission;
});

it("uses a statistics-specific destructive confirm class instead of a generic danger class", async () => {
  render(<StatisticsScreen {...baseProps()} />);

  await userEvent.click(screen.getByRole("button", { name: "重置统计数据" }));
  const confirm = screen.getByRole("button", { name: "确认删除全部统计" });

  expect(confirm).toHaveClass("statistics-reset-confirm");
  expect(confirm).not.toHaveClass("danger");
});

it("keeps the current trend visible if reset fails", async () => {
  const onReset = vi.fn().mockRejectedValue(new Error("reset-failed"));
  const props = propsWithTenIntervalPoints();
  const { rerender } = render(<StatisticsScreen {...props} onReset={onReset} />);

  await userEvent.click(screen.getByRole("button", { name: "音程" }));
  await userEvent.click(screen.getByRole("button", { name: "重置统计数据" }));
  await userEvent.click(screen.getByRole("button", { name: "确认删除全部统计" }));
  await waitFor(() => expect(onReset).toHaveBeenCalledOnce());
  rerender(<StatisticsScreen {...props} error="重置失败，请重试。" onReset={onReset} />);

  expect(screen.getByRole("alert")).toHaveTextContent("重置失败，请重试。");
  expect(screen.getByRole("dialog", { name: "确认重置统计数据" })).toBeVisible();
  expect(screen.getByRole("img", { name: "音程最近10次完整训练得分趋势" })).toBeVisible();
  expect(screen.queryByText("最近还没有完成的音程训练记录")).toBeNull();
});
