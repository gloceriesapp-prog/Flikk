export interface CatalogueTreeCategory {
  id: string;
  name: string;
  subCategories: { id: string; name: string }[];
}
