// 基于上游 tasks-table.tsx 的表格、工具栏和分页。
import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  type ColumnDef,
  type SortingState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DataTableColumnHeader,
  DataTablePagination,
  DataTableToolbar,
} from '@/components/data-table'
import type { History } from './dashboard'
import { roles } from './demo-data'

export function ReportsTable({
  data,
  onGenerate,
}: {
  data: History[]
  onGenerate: (row: History) => void
}) {
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [globalFilter, setGlobalFilter] = useState('')
  const columns: ColumnDef<History>[] = [
    {
      accessorKey: 'interviewer_name',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='面试官' />
      ),
      cell: ({ row }) => row.original.interviewer_name || '未记录',
    },
    {
      id: 'role',
      accessorFn: (row) =>
        roles.find((r) => r.id === row.role_id)?.short || '未知',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='岗位' />
      ),
      filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
    },
    {
      id: 'mode',
      accessorFn: (row) => (row.mode === 'special' ? '专项面试' : '完整面试'),
      header: '面试类型',
    },
    {
      accessorKey: 'created_at',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='日期' />
      ),
      cell: ({ row }) =>
        new Date(
          row.original.created_at.endsWith('Z')
            ? row.original.created_at
            : row.original.created_at + 'Z'
        ).toLocaleString(),
    },
    {
      accessorKey: 'overall_score',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='评分' />
      ),
      cell: ({ row }) => row.original.overall_score ?? '—',
    },
    {
      id: 'completion',
      accessorFn: (row) =>
        row.status === 'active'
          ? '进行中'
          : row.complete
            ? '已完成'
            : '提前结束',
      header: '完成情况',
      filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
    },
    {
      id: 'status',
      accessorFn: (row) =>
        ({
          ready: '已生成',
          pending: '待生成',
          generating: '生成中',
          failed: '生成失败',
        })[row.report_status || ''] || '未生成',
      header: '报告状态',
      filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
    },
    {
      id: 'actions',
      cell: ({ row }) =>
        row.original.report_status === 'ready' ? (
          <Link
            className='underline'
            to='/report'
            search={{
              role: row.original.role_id === 'web' ? 'web' : 'cpp',
              iid: row.original.id,
            }}
          >
            查看详情
          </Link>
        ) : row.original.report_status === 'pending' ||
          row.original.report_status === 'failed' ? (
          <Button
            variant='ghost'
            size='sm'
            onClick={() => onGenerate(row.original)}
          >
            {row.original.report_status === 'failed' ? '重试' : '生成报告'}
          </Button>
        ) : null,
    },
  ]
  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnVisibility, globalFilter },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: (row, _id, value) =>
      `${row.original.interviewer_name || ''} ${row.original.role_id} ${row.original.created_at} ${roles.find((r) => r.id === row.original.role_id)?.name || ''}`
        .toLowerCase()
        .includes(String(value).toLowerCase()),
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
  })
  return (
    <div
      className={cn(
        'max-sm:has-[div[role="toolbar"]]:mb-16',
        'flex flex-1 flex-col gap-4'
      )}
    >
      <DataTableToolbar
        table={table}
        searchPlaceholder='搜索报告...'
        filters={[
          {
            columnId: 'role',
            title: '岗位',
            options: roles.map((r) => ({ label: r.short, value: r.short })),
          },
          {
            columnId: 'status',
            title: '报告状态',
            options: ['已生成', '待生成', '生成中', '生成失败'].map(
              (value) => ({ label: value, value })
            ),
          },
          {
            columnId: 'completion',
            title: '完成情况',
            options: ['进行中', '已完成', '提前结束'].map((value) => ({
              label: value,
              value,
            })),
          },
        ]}
      />
      <div className='overflow-hidden rounded-md border'>
        <Table className='min-w-xl'>
          <TableHeader>
            {table.getHeaderGroups().map((g) => (
              <TableRow key={g.id}>
                {g.headers.map((h) => (
                  <TableHead key={h.id} colSpan={h.colSpan}>
                    {h.isPlaceholder
                      ? null
                      : flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className='h-24 text-center'
                >
                  暂无记录
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <DataTablePagination table={table} className='mt-auto' />
    </div>
  )
}
