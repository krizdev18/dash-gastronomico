import { Suspense } from "react";
import { createProduct } from "@/app/panel/actions";
import { BackToCarta } from "@/components/panel/back-to-carta";
import { PageHeader } from "@/components/panel/page-header";
import { ProductForm } from "@/components/panel/product-form";
import { apiGet } from "@/lib/api";
import type { Category, OptionGroup } from "@/lib/types";

export default function NewProductPage({
  params,
  searchParams,
}: PageProps<"/panel/[localId]/carta/nuevo">) {
  return (
    <div className="grid gap-8">
      <div className="grid gap-4">
        <Suspense>
          <BackToCarta params={params} />
        </Suspense>
        <PageHeader
          eyebrow="Carta"
          title="Nuevo"
          accent="producto."
          description="Cargalo una vez y aparece en la carta online y en lo que ofrece el agente."
        />
      </div>
      <Suspense fallback={<div className="h-96 max-w-2xl animate-pulse rounded-3xl bg-muted" />}>
        <NewProduct params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function NewProduct({
  params,
  searchParams,
}: {
  params: Promise<{ localId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ localId }, { categoryId }] = await Promise.all([params, searchParams]);
  const [categories, optionGroups] = await Promise.all([
    apiGet<Category[]>(`/locals/${localId}/categories`),
    apiGet<OptionGroup[]>(`/locals/${localId}/option-groups`),
  ]);
  return (
    <ProductForm
      action={createProduct.bind(null, localId)}
      categories={categories}
      optionGroups={optionGroups}
      defaultCategoryId={typeof categoryId === "string" ? categoryId : undefined}
      submitLabel="Crear producto"
    />
  );
}
