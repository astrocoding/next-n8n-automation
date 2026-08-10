export const ALLOWED_PAGE_SIZES = [5, 10, 15, 25, 50, 100] as const;
export type PageSize = (typeof ALLOWED_PAGE_SIZES)[number];

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT: PageSize = 10;

export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
  search?: string;
  sort?: string;
  order: "asc" | "desc";
}

export function parsePaginationParams(
  searchParams: URLSearchParams,
  defaultSortColumn = "createdAt"
): PaginationParams {
  const rawPage = parseInt(searchParams.get("page") ?? `${DEFAULT_PAGE}`, 10);
  const page = isNaN(rawPage) || rawPage < 1 ? DEFAULT_PAGE : rawPage;

  const rawLimit = parseInt(searchParams.get("limit") ?? `${DEFAULT_LIMIT}`, 10);
  const limit = (ALLOWED_PAGE_SIZES.includes(rawLimit as PageSize)
    ? rawLimit
    : DEFAULT_LIMIT) as PageSize;

  const offset = (page - 1) * limit;
  const search = searchParams.get("search")?.trim() || undefined;
  const sort = searchParams.get("sort")?.trim() || defaultSortColumn;
  const rawOrder = searchParams.get("order")?.toLowerCase();
  const order: "asc" | "desc" = rawOrder === "asc" ? "asc" : "desc";

  return {
    page,
    limit,
    offset,
    search,
    sort,
    order,
  };
}
