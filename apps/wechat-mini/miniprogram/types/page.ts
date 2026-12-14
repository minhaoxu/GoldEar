export type PageInstance<Data extends object> = {
  data: Data;
  setData(update: Partial<Data>): void;
};

export type ValueEvent<Value = string> = Readonly<{
  detail: Readonly<{ value: Value }>;
}>;

export type DatasetEvent = Readonly<{
  currentTarget: Readonly<{
    dataset: Readonly<Record<string, string | number | undefined>>;
  }>;
}>;
