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
import type { GrowthPoint } from './dashboard'
import type { RoleId } from './demo-data'

export function GrowthTable({
  data,
  role,
}: {
  data: GrowthPoint[]
  role: RoleId
}) {
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [globalFilter, setGlobalFilter] = useState('')
  const columns: ColumnDef<GrowthPoint>[] = [
    {
      accessorKey: 'finished_at',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='日期 (UTC)' />
      ),
      cell: ({ row }) => row.original.finished_at?.slice(0, 10) || '不可用',
    },
    {
      accessorKey: 'overall_score',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='评分' />
      ),
    },
    {
      accessorKey: 'rubric_version',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='评分版本' />
      ),
    },
    {
      accessorKey: 'complete',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='完成情况' />
      ),
      cell: ({ row }) => (row.original.complete ? '完整面试' : '提前结束'),
    },
    {
      id: 'actions',
      cell: ({ row }) => (
        <Link
          className='underline'
          to='/report'
          search={{ role, iid: row.original.interview_id }}
        >
          查看报告
        </Link>
      ),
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
      `${row.original.finished_at} ${row.original.rubric_version}`.includes(
        String(value)
      ),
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
      <DataTableToolbar table={table} searchPlaceholder='Filter reports...' />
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
                  No results.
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
