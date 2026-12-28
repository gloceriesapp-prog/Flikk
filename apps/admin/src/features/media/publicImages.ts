import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { publicImageStore } from '../../../../../packages/product-form/src/server/publicImages';

export const storePublicImage = publicImageStore(supabaseAdmin);
