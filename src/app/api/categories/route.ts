import { NextRequest } from "next/server";
import { z } from "zod";
import { requireActiveSession } from "@/lib/auth/guards";
import { parsePaginationParams } from "@/lib/http/pagination";
import { apiSuccess } from "@/lib/http/response";
import { apiError, handleRouteError } from "@/lib/http/error";
import { getCategories, getPaginatedCategories, createCategory } from "@/features/categories/queries";

const createCategorySchema = z.object({
  categoryName: z.string().min(1, "Category name is required.").max(100),
  recipientName: z.string().optional().nullable(),
  accountNumber: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireActiveSession();
    const hasParams = req.nextUrl.searchParams.has("page") || req.nextUrl.searchParams.has("limit") || req.nextUrl.searchParams.has("search");

    if (hasParams) {
      const pagination = parsePaginationParams(req.nextUrl.searchParams, "categoryName");
      const result = await getPaginatedCategories(user.userId, pagination);
      const totalPages = Math.ceil(result.totalItems / pagination.limit) || 1;

      return apiSuccess(result.data, "Categories retrieved successfully.", 200, {
        page: pagination.page,
        limit: pagination.limit,
        totalItems: result.totalItems,
        totalPages,
      });
    }

    const categories = await getCategories(user.userId);
    return apiSuccess(categories, "Categories retrieved successfully.");
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireActiveSession();

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError(400, "BAD_REQUEST", "Invalid JSON payload.");
    }

    const parsed = createCategorySchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return apiError(422, "VALIDATION_ERROR", firstIssue?.message || "Validation failed.");
    }

    const category = await createCategory(user.userId, parsed.data);
    return apiSuccess(category, "Category created successfully.", 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
