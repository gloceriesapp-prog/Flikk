// Customer-facing grouped category browse — "Title, then a row of
// category images underneath it" (apps/customer/src/components/
// CategorySections/), real rows a founder manages via admin's own
// Categories screen: category_sections is the title, categories.section_id
// is which title a category belongs to (apps/admin/src/components/
// categories/SectionPicker.tsx sets it when adding/editing a category).
//
// Sections with zero categories are still returned (a founder may have
// just created the title and not added categories yet) — the customer app
// skips rendering an empty one rather than this route hiding it, same
// convention CategorySectionGroup.tsx already used before real data
// existed. Every active category is returned with show_on_home; the Home
// screen's section shows a title only when its own show_on_home is on, and
// inside it only categories with show_on_home; Categories shows all.
import { Router } from 'express';
import {groupedDirectory,pageProducts,navigationCopy} from '../customer-experience/categoryPages.js';

export const categorySectionsRouter = Router();

categorySectionsRouter.get('/', async (req, res, next) => {
  try {
    const [products,copy]=await Promise.all([pageProducts(),navigationCopy()]);
    res.json(groupedDirectory(products,copy));
  } catch (err) {
    next(err);
  }
});
