import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { IntervalConfig, DEFAULT_INTERVAL_CONFIG } from "./IntervalConfig";
import {
  INTERVAL_IDS,
  INTERVAL_LABELS,
  type IntervalConfig as IntervalConfigModel,
} from "../features/interval/model";

afterEach(cleanup);

it("shows the interval controls and submits the default interval setup", async () => {
  const onStart = vi.fn();

  render(<IntervalConfig initialConfig={DEFAULT_INTERVAL_CONFIG} onStart={onStart} />);

  for (const intervalId of INTERVAL_IDS) {
    expect(screen.getByRole("checkbox", { name: INTERVAL_LABELS[intervalId] })).toBeVisible();
  }
  for (const name of ["上行旋律", "下行旋律", "和声音程"]) {
    expect(screen.getByRole("checkbox", { name })).toBeVisible();
  }
  for (const name of ["10题", "20题", "50题"]) {
    expect(screen.getByRole("radio", { name })).toBeVisible();
  }
  expect(screen.getByRole("combobox", { name: "最低音" })).toBeVisible();
  expect(screen.getByRole("combobox", { name: "最高音" })).toBeVisible();

  await userEvent.click(screen.getByRole("button", { name: "开始训练" }));

  expect(onStart).toHaveBeenCalledWith({
    ...DEFAULT_INTERVAL_CONFIG,
    candidateSet: INTERVAL_IDS,
    forms: ["melodicAscending"],
  });
});

it("rejects fewer than two interval candidates", async () => {
  render(
    <IntervalConfig
      initialConfig={{
        ...DEFAULT_INTERVAL_CONFIG,
        candidateSet: ["P1"],
      }}
      onStart={vi.fn()}
    />,
  );

  await userEvent.click(screen.getByRole("button", { name: "开始训练" }));

  expect(screen.getByRole("alert")).toHaveTextContent("至少选择两个候选音程");
});

it("rejects zero playback forms", async () => {
  render(
    <IntervalConfig
      initialConfig={{
        ...DEFAULT_INTERVAL_CONFIG,
        forms: [],
      }}
      onStart={vi.fn()}
    />,
  );

  await userEvent.click(screen.getByRole("button", { name: "开始训练" }));

  expect(screen.getByRole("alert")).toHaveTextContent("至少选择一种播放形式");
});

it("blocks an interval and form combination that cannot fit in the configured range", async () => {
  const invalid: IntervalConfigModel = {
    ...DEFAULT_INTERVAL_CONFIG,
    candidateSet: ["P8", "M7"],
    forms: ["harmonic"],
    questionRange: { minMidi: 84, maxMidi: 84 },
  };

  render(<IntervalConfig initialConfig={invalid} onStart={vi.fn()} />);

  await userEvent.click(screen.getByRole("button", { name: "开始训练" }));

  expect(screen.getByRole("alert")).toHaveTextContent("当前音域无法生成和声音程的纯八度");
});

it("rejects a reversed question range with the concrete message", async () => {
  render(
    <IntervalConfig
      initialConfig={{
        ...DEFAULT_INTERVAL_CONFIG,
        questionRange: { minMidi: 72, maxMidi: 60 },
      }}
      onStart={vi.fn()}
    />,
  );

  await userEvent.click(screen.getByRole("button", { name: "开始训练" }));

  expect(screen.getByRole("alert")).toHaveTextContent("最低音不能高于最高音");
});

it("rejects a question range outside the playable bounds with the concrete message", async () => {
  render(
    <IntervalConfig
      initialConfig={{
        ...DEFAULT_INTERVAL_CONFIG,
        questionRange: { minMidi: 36, maxMidi: 47 },
      }}
      onStart={vi.fn()}
    />,
  );

  await userEvent.click(screen.getByRole("button", { name: "开始训练" }));

  expect(screen.getByRole("alert")).toHaveTextContent("音域必须位于C3至C6之间");
});
