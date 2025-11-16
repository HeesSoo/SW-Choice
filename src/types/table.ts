export interface Column<T> {
  key: keyof T;
  label: string;
  editable?: boolean;
  render?: (value: any, row: T) => string;
  width?: string;
}

export interface TableConfig<T> {
  columns: Column<T>[];
  data: T[];
  editable?: boolean;
  onEdit?: (rowIndex: number, key: keyof T, value: any) => void;
  onDelete?: (rowIndex: number) => void;
}
