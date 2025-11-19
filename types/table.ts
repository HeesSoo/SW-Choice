export interface Column<T> {
  key: keyof T;
  label: string;
  editable?: boolean | ((row: T) => boolean);
  render?: (value: any, row: T) => string;
  width?: string;
  inputType?: 'text' | 'select' | 'date' | 'textarea';
  options?: Array<{ label: string; value: string }>;
}

export interface TableConfig<T> {
  columns: Column<T>[];
  data: T[];
  editable?: boolean;
  onEdit?: (rowIndex: number, key: keyof T, value: any) => void;
  onDelete?: (rowIndex: number) => void;
}
