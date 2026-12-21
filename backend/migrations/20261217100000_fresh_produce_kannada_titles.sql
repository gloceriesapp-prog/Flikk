-- Fruits & Vegetables: customer-facing titles as "English (Kannada)" from the
-- shop's produce list (GL-000..GL-070), and Kokum moved into Fruits &
-- Vegetables > Daily Essentials. Each rename applies only while the product
-- still has the title read on 2026-12-17, so later admin edits are kept.
-- Prices, photos, stock, stores and rejected duplicates are untouched.
-- Kannada-script translations of renamed titles need the usual regeneration.
BEGIN;
SET LOCAL lock_timeout='5s';
UPDATE public.products SET name='Carrot (Gajjari)' WHERE id='c7c28801-a549-41b7-9555-0cb0b146a900' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Carrot'; -- GL-001
UPDATE public.products SET name='Beans (Hurulikayi)' WHERE id='39e5985b-c464-4ff7-b71f-e957361103aa' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Beans'; -- GL-002
UPDATE public.products SET name='Local Ridge Gourd (Heerekayi)' WHERE id='592d002e-a7ff-449e-8b6c-71eef056583f' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Local Ridge Gourd'; -- GL-003
UPDATE public.products SET name='Ginger (Shunti)' WHERE id='6b668b6b-ac61-48a4-b0b1-668e43e05abc' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Ginger'; -- GL-004
UPDATE public.products SET name='Fresh Moringa Leaves (Nugge Soppu)' WHERE id='49ecb5cf-9ee9-45e6-b3a2-e229d2c03476' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Fresh Moringa Leaves'; -- GL-005
UPDATE public.products SET name='Sweet Potato (Genasu)' WHERE id='9e681eb6-e9bc-409f-ba99-952a11b8dc8d' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Sweet Potato'; -- GL-007
UPDATE public.products SET name='Mushroom (Anabe)' WHERE id='0b6a7866-9a3f-41b7-aa9e-9243c1724f98' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Mushroom'; -- GL-008
UPDATE public.products SET name='Banana Stem (Baale Dindu)' WHERE id='805e3e90-31d8-416d-a48a-9e83e1a50280' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Banana Stem'; -- GL-009
UPDATE public.products SET name='Garlic (Bellulli)' WHERE id='698b8bfc-84f7-4557-9006-9cac091bfc67' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Garlic'; -- GL-012
UPDATE public.products SET name='Lemon (Nimbe Hannu)' WHERE id='96c60523-095b-4d99-8287-f3882faab950' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Lemon'; -- GL-015
UPDATE public.products SET name='Organic Fresh Amaranth Leaves (Dantu Soppu / Harive Soppu)' WHERE id='22681284-2ff5-436c-b971-32ae14347167' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Amaranth Leaves'; -- GL-016
UPDATE public.products SET name='Drumstick (Nuggekayi)' WHERE id='ba8dd352-e8ec-4c16-abc6-f41c83e87cf6' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Drumstick'; -- GL-017
UPDATE public.products SET name='Red & Yellow Capsicum (Kempu & Haladi Donne Menasinakayi)' WHERE id='c8525a42-400f-4c27-97f5-af1e91732c37' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Red & Yellow Capsicum'; -- GL-019
UPDATE public.products SET name='Raw Banana (Baalekayi)' WHERE id='817722cc-60c8-4f0d-b845-d3b804a750ff' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Raw Banana'; -- GL-020
UPDATE public.products SET name='Kokum (Punarpuli / Murugalu)' WHERE id='29098ee8-dc42-4e3d-891b-fcb5d9210ce8' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Kokum'; -- GL-021
UPDATE public.products SET name='Fresh Peeled Green Peas (Batani)' WHERE id='245ac933-4643-41a4-8fec-bd99d67b5be2' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Fresh Peeled Green Peas'; -- GL-023
UPDATE public.products SET name='Bottle Gourd (Sorekayi)' WHERE id='16165756-a5c3-47af-9ea1-fb1e85bd6b2f' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Bottle Gourd'; -- GL-024
UPDATE public.products SET name='Coriander Leaves (Kothambari Soppu)' WHERE id='8b741eb7-eda8-4be2-9501-90276f1f2af1' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Coriander Leaves'; -- GL-025
UPDATE public.products SET name='Local Basale Leaves (Basale Soppu)' WHERE id='c3339ff7-5438-4b0f-bba4-ce06107c0f44' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Local Basale Leaves'; -- GL-026
UPDATE public.products SET name='Cauliflower (Hoosukosu)' WHERE id='8a5af688-8fc4-4d2f-b91c-749b8bef2171' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Cauliflower'; -- GL-027
UPDATE public.products SET name='Raw Jackfruit (Halasinakayi)' WHERE id='814e0b81-faae-4f2d-8823-c50e52f43f90' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Raw Jackfruit'; -- GL-030
UPDATE public.products SET name='Cluster Beans (Guar / Gorikayi)' WHERE id='a78251e0-1d6e-47f2-924a-0a8cab83822c' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Cluster Beans (Guar)'; -- GL-033
UPDATE public.products SET name='Bitter Gourd (Karela / Haagalakayi)' WHERE id='ce3eb5f5-2a9f-4985-bd19-3512e47999f0' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Bitter Gourd (Karela)'; -- GL-034
UPDATE public.products SET name='Mattu Red Amaranth Leaves (Kempu Harive Soppu)' WHERE id='36f57ee8-106e-45b0-bac1-c9eeb161cd79' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Mattu Red Amaranth Leaves'; -- GL-036
UPDATE public.products SET name='Barkur Green Brinjal (Barkur Badanekayi)' WHERE id='995fcab2-4085-40d9-a603-096c3a5b0159' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Barkur Green Brinjal'; -- GL-037
UPDATE public.products SET name='White Radish (Moolangi)' WHERE id='a3c24850-99b0-443d-af91-dbd24e3bcb13' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='White Radish'; -- GL-038
UPDATE public.products SET name='Tender Jackfruit (Gujje / Halasinakayi Gujje)' WHERE id='e2802ad1-b611-4ecf-988b-acf763849c9d' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Tender Jackfruit (Gujje)'; -- GL-039
UPDATE public.products SET name='Betel Leaves (Paan / Veelyadele)' WHERE id='0ffc1a0c-591b-4e25-a968-e51714ec0514' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Betel Leaves (Paan)'; -- GL-040
UPDATE public.products SET name='Snake Gourd (Padavalakayi)' WHERE id='15e2c843-1add-46b7-be98-d441819a84c0' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Snake Gourd'; -- GL-042
UPDATE public.products SET name='Mangalore Cucumber (Mangalore Southekayi)' WHERE id='2000af8c-7fc4-4cfd-bab9-3782bbbfe56c' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Mangalore Cucumber'; -- GL-045
UPDATE public.products SET name='Elephant Foot Yam (Suvarna Gadde)' WHERE id='d1275b0f-5246-48df-a6ed-ac60d19bfea1' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Elephant Foot Yam'; -- GL-046
UPDATE public.products SET name='Bamboo Shoot (Kanile / Bidiru Kanile)' WHERE id='5cd1d886-4c6e-4b10-bc84-a1a3e59de3bd' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Bamboo Shoot'; -- GL-047
UPDATE public.products SET name='Coconut (Thenginakayi)' WHERE id='71156a07-0f1e-4a24-be81-ec78cbdedd3d' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Coconut'; -- GL-048
UPDATE public.products SET name='Ridge Gourd (Heerekayi)' WHERE id='7395011c-3f5f-41d6-b16a-6179b4a31c74' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Ridge Gourd'; -- GL-049
UPDATE public.products SET name='Spring Onion (Eerulli Hoovu)' WHERE id='75aef6dc-cc35-424f-ac8e-39f443bee770' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Spring Onion'; -- GL-050
UPDATE public.products SET name='Methi Leaves (Menthe Soppu)' WHERE id='3b2157e7-5837-406d-a23c-94f038a83560' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Methi Leaves'; -- GL-051
UPDATE public.products SET name='Lady Finger (Okra / Bendekayi)' WHERE id='87920520-c9e8-4b98-8aac-4fa3a99306d9' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Lady Finger (Okra)'; -- GL-052
UPDATE public.products SET name='Green Pumpkin (Hasiru Kumbalakayi)' WHERE id='9a293570-a8be-4f60-9e54-9c5ce9adf7f4' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Green Pumpkin'; -- GL-054
UPDATE public.products SET name='Mint Leaves (Pudina Soppu)' WHERE id='8b9caf2a-3e2e-471c-9c69-1a17101fff54' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Mint Leaves'; -- GL-055
UPDATE public.products SET name='Palak (Spinach / Palak Soppu)' WHERE id='f751ba0c-00a7-4fbf-a543-5632b4266960' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Palak (Spinach)'; -- GL-056
UPDATE public.products SET name='Green Capsicum (Hasiru Donne Menasinakayi)' WHERE id='761af3e3-c4a1-4c16-bd20-69365ebee580' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Green Capsicum'; -- GL-057
UPDATE public.products SET name='Chow Chow (Seeme Badanekayi)' WHERE id='bb4116f1-8aa5-461d-b59b-42a21a39192f' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Chow Chow'; -- GL-059
UPDATE public.products SET name='Dill Leaves (Sabbasige Soppu)' WHERE id='52bce531-05ff-48f4-ba1c-f0c8251cb516' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Dill Leaves'; -- GL-060
UPDATE public.products SET name='Cabbage (Elekosu)' WHERE id='d2ddd9d9-decc-45d6-8f83-bfd84f993207' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Cabbage'; -- GL-062
UPDATE public.products SET name='Patra Leaves (Kesuvina Ele)' WHERE id='a88a268a-470e-4a6d-ba32-57540220d800' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Patra Leaves'; -- GL-064
UPDATE public.products SET name='Sweet Corn (Musukina Jola)' WHERE id='80633119-99de-478f-828e-e16da677674d' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Sweet Corn'; -- GL-065
UPDATE public.products SET name='Ivy Gourd (Tondekayi)' WHERE id='00a38ef5-ff42-4730-93ae-533c4a711b48' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Ivy Gourd'; -- GL-066
UPDATE public.products SET name='Green Cucumber (Southekayi)' WHERE id='595c717a-3cfd-47e7-9b8c-c7588b1139fd' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Green Cucumber'; -- GL-067
UPDATE public.products SET name='Pointed Gourd (Parwal / Thondekayi)' WHERE id='9436607f-28bd-4e32-9a17-ae1056f9f8ad' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Pointed Gourd'; -- GL-068
UPDATE public.products SET name='Raw Mango (Mavinakayi)' WHERE id='a4711905-43a6-46ea-97a4-1e827bc522b9' AND btrim(regexp_replace(name, '\s+', ' ', 'g'))='Raw Mango'; -- GL-070
-- GL-021 Kokum: into Fruits & Vegetables > Daily Essentials, like Ginger/Coconut.
UPDATE public.products SET category='Fruits & Vegetables', sub_category_id='2df8496f-225c-48b0-b7f7-80185e6d73fd'
  WHERE id='29098ee8-dc42-4e3d-891b-fcb5d9210ce8' AND category='Cooking Essentials';
COMMIT;
