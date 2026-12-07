/**
 * Development seed: realistic Tunisian demo data for every role.
 *
 *   pnpm --filter @pickuply/api db:seed
 *
 * Idempotent and non-destructive: rerun it at any time to restore the demo data. Demo accounts,
 * restaurants, branches, hours, menus, team and promotions are upserted by natural keys; the order
 * history is generated once; the live kitchen orders are refreshed (previous demo orders still in
 * progress are cancelled, never deleted). Nothing else in the database is touched.
 *
 * Guarded (src/config/demo-guard.ts): needs the explicit `--demo` flag, refuses NODE_ENV=production
 * and non-local database hosts. The API also refuses demo-account sign-ins in production.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { assertDemoSeedAllowed } from '../src/config/demo-guard.js';
import { hashPassword } from '../src/modules/auth/password.js';
import { createTrackingId } from '../src/domain/tracking-token.js';
import { seedReferenceData } from './reference-data.js';

const envFile = resolve(import.meta.dirname, '../.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);
assertDemoSeedAllowed(process.env, process.argv);
const url = process.env.DATABASE_URL ?? '';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

/** Demo-only password shared by all seeded accounts (documented in README). */
export const DEMO_PASSWORD = 'Pickuply2026';
const TND = (dinars: number) => Math.round(dinars * 1000);
const HH = (h: number, m = 0) => h * 60 + m;

interface ProductSeed {
  name: string;
  description: string;
  price: number;
  prep?: number;
  tags?: string[];
  featured?: boolean;
  variants?: { name: string; delta: number; default?: boolean }[];
  groups?: { name: string; min: number; max: number; extras: { name: string; delta: number }[] }[];
}
interface RestaurantSeed {
  slug: string;
  name: string;
  description: string;
  cuisines: string[];
  phone: string;
  status?: 'ACTIVE' | 'PENDING_APPROVAL';
  branches: {
    name: string;
    street: string;
    city: string;
    governorate: string;
    lat: number;
    lng: number;
    prep: number;
    hours: [number, number][];
  }[];
  menu: Record<string, ProductSeed[]>;
}

const DAILY = (open: number, close: number): [number, number][] => [[open, close]];

const RESTAURANTS: RestaurantSeed[] = [
  {
    slug: 'dar-el-lablabi',
    name: 'Dar El Lablabi',
    description:
      'Le lablabi comme à la maison : pois chiches mijotés, pain rassis, harissa maison et huile d’olive de Zaghouan.',
    cuisines: ['tunisienne', 'street-food'],
    phone: '+21671234501',
    branches: [
      {
        name: 'Lafayette',
        street: '12 Rue de Palestine',
        city: 'Tunis',
        governorate: 'Tunis',
        lat: 36.8139,
        lng: 10.1796,
        prep: 8,
        hours: DAILY(HH(7), HH(23)),
      },
      {
        name: 'La Marsa',
        street: '5 Avenue Habib Bourguiba',
        city: 'La Marsa',
        governorate: 'Tunis',
        lat: 36.8783,
        lng: 10.3247,
        prep: 10,
        hours: DAILY(HH(8), HH(1)),
      },
    ],
    menu: {
      Classiques: [
        {
          name: 'Lablabi',
          description: 'Bouillon de pois chiches, pain, cumin, harissa et huile d’olive.',
          price: 4.5,
          prep: 6,
          featured: true,
          tags: ['végétarien', 'épicé'],
          variants: [
            { name: 'Normal', delta: 0, default: true },
            { name: 'Avec thon', delta: 1.5 },
          ],
          groups: [
            {
              name: 'Suppléments',
              min: 0,
              max: 3,
              extras: [
                { name: 'Œuf poché', delta: 0.8 },
                { name: 'Câpres', delta: 0.5 },
                { name: 'Harissa extra', delta: 0 },
              ],
            },
          ],
        },
        {
          name: 'Brik à l’œuf',
          description: 'Feuille de malsouka croustillante, œuf coulant, thon, persil.',
          price: 3.5,
          prep: 5,
          featured: true,
        },
        {
          name: 'Kafteji',
          description: 'Légumes frits hachés, œuf, piment et frites maison.',
          price: 9,
          prep: 10,
          tags: ['épicé'],
        },
        {
          name: 'Ojja merguez',
          description: 'Sauce tomate pimentée, merguez grillées et œufs.',
          price: 12,
          prep: 12,
          tags: ['épicé'],
          variants: [
            { name: 'Merguez', delta: 0, default: true },
            { name: 'Crevettes', delta: 6 },
          ],
        },
      ],
      Boissons: [
        { name: 'Citronnade', description: 'Citron pressé et menthe fraîche.', price: 3, prep: 2 },
        {
          name: 'Thé à la menthe',
          description: 'Thé vert, menthe, pignons en option.',
          price: 2.5,
          prep: 3,
          groups: [{ name: 'Option', min: 0, max: 1, extras: [{ name: 'Pignons', delta: 2 }] }],
        },
      ],
    },
  },
  {
    slug: 'harissa-burger-co',
    name: 'Harissa Burger Co.',
    description: 'Burgers smashés, pain brioché maison et sauces à la harissa fumée.',
    cuisines: ['burgers', 'street-food'],
    phone: '+21671234502',
    branches: [
      {
        name: 'Les Berges du Lac',
        street: 'Rue du Lac Biwa',
        city: 'Tunis',
        governorate: 'Tunis',
        lat: 36.8431,
        lng: 10.2736,
        prep: 12,
        hours: DAILY(HH(11), HH(23, 30)),
      },
    ],
    menu: {
      Burgers: [
        {
          name: 'Burger Harissa',
          description: 'Bœuf smashé, cheddar affiné, oignons confits, mayo harissa fumée.',
          price: 18,
          prep: 12,
          featured: true,
          variants: [
            { name: 'Simple', delta: 0, default: true },
            { name: 'Double', delta: 6 },
          ],
          groups: [
            {
              name: 'Cuisson',
              min: 1,
              max: 1,
              extras: [
                { name: 'À point', delta: 0 },
                { name: 'Bien cuit', delta: 0 },
              ],
            },
            {
              name: 'Suppléments',
              min: 0,
              max: 3,
              extras: [
                { name: 'Cheddar', delta: 1.5 },
                { name: 'Œuf', delta: 1 },
                { name: 'Jalapeños', delta: 1 },
              ],
            },
          ],
        },
        {
          name: 'Chicken Crispy',
          description: 'Poulet mariné au babeurre, croustillant, salade de chou.',
          price: 16.5,
          prep: 11,
        },
        {
          name: 'Veggie Merguez',
          description: 'Galette pois chiches & épices merguez, sauce tahini.',
          price: 15,
          prep: 10,
          tags: ['végétarien'],
        },
      ],
      Accompagnements: [
        {
          name: 'Frites maison',
          description: 'Pommes de terre de Jendouba, sel au thym.',
          price: 5,
          prep: 6,
          variants: [
            { name: 'Moyenne', delta: 0, default: true },
            { name: 'Grande', delta: 2 },
          ],
        },
        {
          name: 'Milkshake aux dattes',
          description: 'Deglet Nour, lait, vanille.',
          price: 8.5,
          prep: 4,
          featured: true,
        },
      ],
    },
  },
  {
    slug: 'forno-carthage',
    name: 'Forno Carthage',
    description: 'Pizzas napolitaines au feu de bois, farine italienne et produits tunisiens.',
    cuisines: ['pizza'],
    phone: '+21671234503',
    branches: [
      {
        name: 'Carthage Byrsa',
        street: 'Avenue de la République',
        city: 'Carthage',
        governorate: 'Tunis',
        lat: 36.8529,
        lng: 10.3233,
        prep: 15,
        hours: [
          [HH(12), HH(15)],
          [HH(18, 30), HH(23, 30)],
        ],
      },
    ],
    menu: {
      Pizzas: [
        {
          name: 'Margherita',
          description: 'Tomate San Marzano, mozzarella, basilic.',
          price: 14,
          prep: 12,
          variants: [
            { name: 'Moyenne', delta: 0, default: true },
            { name: 'Grande', delta: 6 },
          ],
        },
        {
          name: 'La Tunisienne',
          description: 'Thon, olives de Sfax, câpres, harissa douce, œuf.',
          price: 17,
          prep: 13,
          featured: true,
          tags: ['épicé'],
          variants: [
            { name: 'Moyenne', delta: 0, default: true },
            { name: 'Grande', delta: 6 },
          ],
        },
        {
          name: 'Calzone',
          description: 'Jambon de dinde, champignons, ricotta.',
          price: 19,
          prep: 14,
        },
      ],
      Desserts: [{ name: 'Tiramisu', description: 'Mascarpone, café, cacao.', price: 9, prep: 2 }],
    },
  },
  {
    slug: 'green-bowl-tunis',
    name: 'Green Bowl',
    description: 'Bowls frais et équilibrés, sauces maison, produits de saison.',
    cuisines: ['healthy'],
    phone: '+21671234504',
    branches: [
      {
        name: 'Centre Urbain Nord',
        street: 'Immeuble Ennour, CUN',
        city: 'Tunis',
        governorate: 'Tunis',
        lat: 36.8445,
        lng: 10.1966,
        prep: 8,
        hours: DAILY(HH(9), HH(21)),
      },
    ],
    menu: {
      Bowls: [
        {
          name: 'Bowl Méditerranéen',
          description: 'Boulgour, pois chiches rôtis, feta, concombre, sauce citron.',
          price: 16,
          prep: 7,
          featured: true,
          tags: ['végétarien'],
        },
        {
          name: 'Bowl Poulet Chermoula',
          description: 'Riz complet, poulet chermoula, légumes grillés.',
          price: 18.5,
          prep: 8,
          groups: [
            {
              name: 'Sauce',
              min: 1,
              max: 1,
              extras: [
                { name: 'Tahini', delta: 0 },
                { name: 'Yaourt menthe', delta: 0 },
                { name: 'Harissa douce', delta: 0 },
              ],
            },
          ],
        },
      ],
      Jus: [{ name: 'Jus orange & carotte', description: 'Pressé minute.', price: 6, prep: 3 }],
    },
  },
  {
    slug: 'cafe-sidi-bou',
    name: 'Café Sidi Bou',
    description: 'Café et douceurs tunisiennes face à la baie de Tunis.',
    cuisines: ['cafe-patisserie'],
    phone: '+21671234505',
    branches: [
      {
        name: 'Sidi Bou Saïd',
        street: 'Rue Habib Thameur',
        city: 'Sidi Bou Saïd',
        governorate: 'Tunis',
        lat: 36.8687,
        lng: 10.3417,
        prep: 5,
        hours: DAILY(HH(7), HH(0)),
      },
    ],
    menu: {
      Cafés: [
        {
          name: 'Café direct',
          description: 'Expresso allongé au lait chaud.',
          price: 3.2,
          prep: 3,
        },
        { name: 'Capucin', description: 'Expresso et nuage de lait.', price: 2.8, prep: 2 },
      ],
      Douceurs: [
        {
          name: 'Bambalouni',
          description: 'Beignet tunisien saupoudré de sucre.',
          price: 1.5,
          prep: 4,
          featured: true,
        },
        {
          name: 'Makroudh',
          description: 'Semoule, pâte de dattes et miel (3 pièces).',
          price: 4.5,
          prep: 1,
        },
      ],
    },
  },
  {
    slug: 'sushi-lac-2',
    name: 'Sushi Lac 2',
    description: 'Sushis et poke bowls (en attente de validation).',
    cuisines: ['sushi'],
    phone: '+21671234506',
    status: 'PENDING_APPROVAL',
    branches: [
      {
        name: 'Lac 2',
        street: 'Rue de Tanganyika',
        city: 'Tunis',
        governorate: 'Tunis',
        lat: 36.8466,
        lng: 10.2735,
        prep: 15,
        hours: DAILY(HH(12), HH(23)),
      },
    ],
    menu: { Sushis: [{ name: 'Maki saumon', description: '6 pièces.', price: 14, prep: 10 }] },
  },
];

type Db = typeof prisma;

/** Finds a row by a natural key or creates it; always brings it back to the demo values. */
async function findOrCreate<T extends { id: string }>(
  find: () => Promise<T | null>,
  create: () => Promise<T>,
  update: (row: T) => Promise<T>,
): Promise<T> {
  const row = await find();
  return row ? update(row) : create();
}

async function seedRestaurant(
  db: Db,
  r: RestaurantSeed,
  ownerId: string,
  planId: string,
): Promise<{
  id: string;
  branches: { id: string; prep: number }[];
  products: { id: string; name: string; price: number; prep: number }[];
}> {
  const info = {
    name: r.name,
    description: r.description,
    phone: r.phone,
    status: r.status ?? ('ACTIVE' as const),
    deletedAt: null,
  };
  const restaurant = await db.restaurant.upsert({
    where: { slug: r.slug },
    create: { slug: r.slug, ...info },
    update: info,
  });
  const cuisines = await db.cuisine.findMany({ where: { slug: { in: r.cuisines } } });
  await db.restaurantCuisine.createMany({
    data: cuisines.map((c) => ({ restaurantId: restaurant.id, cuisineId: c.id })),
    skipDuplicates: true,
  });
  await db.restaurantMember.upsert({
    where: { userId_restaurantId: { userId: ownerId, restaurantId: restaurant.id } },
    create: { userId: ownerId, restaurantId: restaurant.id, role: 'OWNER' },
    update: { role: 'OWNER', active: true },
  });
  await db.subscription.upsert({
    where: { restaurantId: restaurant.id },
    create: { restaurantId: restaurant.id, planId, status: 'ACTIVE' },
    update: { planId, status: 'ACTIVE' },
  });
  const menu =
    (await db.menu.findFirst({ where: { restaurantId: restaurant.id } })) ??
    (await db.menu.create({ data: { restaurantId: restaurant.id, name: 'Menu' } }));

  const branches = [];
  for (const b of r.branches) {
    const data = {
      street: b.street,
      city: b.city,
      governorate: b.governorate,
      latitude: b.lat,
      longitude: b.lng,
      basePrepMinutes: b.prep,
      deletedAt: null,
    };
    const branch = await findOrCreate(
      () => db.restaurantBranch.findFirst({ where: { restaurantId: restaurant.id, name: b.name } }),
      () =>
        db.restaurantBranch.create({
          data: { restaurantId: restaurant.id, name: b.name, ...data },
        }),
      (row) => db.restaurantBranch.update({ where: { id: row.id }, data }),
    );
    for (const d of [0, 1, 2, 3, 4, 5, 6]) {
      for (const [o, c] of b.hours) {
        await db.openingHours.upsert({
          where: { branchId_dayOfWeek_opensAt: { branchId: branch.id, dayOfWeek: d, opensAt: o } },
          create: { branchId: branch.id, dayOfWeek: d, opensAt: o, closesAt: c % 1440 },
          update: { closesAt: c % 1440 },
        });
      }
    }
    branches.push({ id: branch.id, prep: b.prep });
  }

  const products = [];
  let position = 0;
  for (const [categoryName, items] of Object.entries(r.menu)) {
    const categoryPosition = position++;
    const category = await findOrCreate(
      () => db.category.findFirst({ where: { restaurantId: restaurant.id, name: categoryName } }),
      () =>
        db.category.create({
          data: {
            restaurantId: restaurant.id,
            menuId: menu.id,
            name: categoryName,
            position: categoryPosition,
          },
        }),
      (row) => db.category.update({ where: { id: row.id }, data: { position: categoryPosition } }),
    );
    for (const [i, p] of items.entries()) {
      const data = {
        categoryId: category.id,
        description: p.description,
        price: TND(p.price),
        prepMinutes: p.prep ?? 8,
        isFeatured: p.featured ?? false,
        isAvailable: true,
        tags: p.tags ?? [],
        position: i,
        deletedAt: null,
      };
      const product = await findOrCreate(
        () => db.product.findFirst({ where: { restaurantId: restaurant.id, name: p.name } }),
        () => db.product.create({ data: { restaurantId: restaurant.id, name: p.name, ...data } }),
        (row) => db.product.update({ where: { id: row.id }, data }),
      );
      for (const [j, v] of (p.variants ?? []).entries()) {
        const vData = { priceDelta: TND(v.delta), isDefault: v.default ?? false, position: j };
        await findOrCreate(
          () => db.productVariant.findFirst({ where: { productId: product.id, name: v.name } }),
          () =>
            db.productVariant.create({ data: { productId: product.id, name: v.name, ...vData } }),
          (row) => db.productVariant.update({ where: { id: row.id }, data: vData }),
        );
      }
      for (const [j, g] of (p.groups ?? []).entries()) {
        const gData = { minSelect: g.min, maxSelect: g.max, position: j };
        const group = await findOrCreate(
          () => db.productExtraGroup.findFirst({ where: { productId: product.id, name: g.name } }),
          () =>
            db.productExtraGroup.create({
              data: { productId: product.id, name: g.name, ...gData },
            }),
          (row) => db.productExtraGroup.update({ where: { id: row.id }, data: gData }),
        );
        for (const [k, e] of g.extras.entries()) {
          const eData = { priceDelta: TND(e.delta), position: k };
          await findOrCreate(
            () => db.productExtra.findFirst({ where: { groupId: group.id, name: e.name } }),
            () => db.productExtra.create({ data: { groupId: group.id, name: e.name, ...eData } }),
            (row) => db.productExtra.update({ where: { id: row.id }, data: eData }),
          );
        }
      }
      products.push({
        id: product.id,
        name: product.name,
        price: product.price,
        prep: product.prepMinutes,
      });
    }
  }
  return { id: restaurant.id, branches, products };
}

async function main(): Promise<void> {
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  await seedReferenceData(prisma);
  const premium = await prisma.subscriptionPlan.findUniqueOrThrow({ where: { code: 'PREMIUM' } });
  const free = await prisma.subscriptionPlan.findUniqueOrThrow({ where: { code: 'FREE' } });

  /** Demo accounts are reset on every run: password, names, role, language, active status. */
  const user = async (
    email: string,
    firstName: string,
    lastName: string,
    extra: { platformRole?: 'SUPER_ADMIN'; phone?: string } = {},
  ) => {
    const reset = {
      firstName,
      lastName,
      passwordHash,
      locale: 'fr',
      status: 'ACTIVE' as const,
      deletedAt: null,
      platformRole: extra.platformRole ?? ('USER' as const),
      ...(extra.phone ? { phone: extra.phone } : {}),
    };
    const u = await prisma.user.upsert({
      where: { email },
      create: { email, ...reset },
      update: reset,
    });
    await prisma.customerProfile.upsert({
      where: { userId: u.id },
      create: { userId: u.id },
      update: {},
    });
    await prisma.loyaltyAccount.upsert({
      where: { userId: u.id },
      create: { userId: u.id },
      update: {},
    });
    return u;
  };
  await user('admin@pickuply.dev', 'Yasmine', 'Trabelsi', { platformRole: 'SUPER_ADMIN' });
  const owner = await user('owner@pickuply.dev', 'Karim', 'Ben Salah', { phone: '+21698111222' });
  const manager = await user('manager@pickuply.dev', 'Sonia', 'Gharbi');
  const staff = await user('staff@pickuply.dev', 'Mehdi', 'Jebali');
  const cashier = await user('cashier@pickuply.dev', 'Salma', 'Trabelsi');
  const cook = await user('cook@pickuply.dev', 'Karim', 'Mansour');
  const customers = [
    await user('customer@pickuply.dev', 'Amel', 'Bouazizi', { phone: '+21655123456' }),
    await user('nour@example.tn', 'Nour', 'Hammami'),
    await user('ahmed@example.tn', 'Ahmed', 'Mansouri'),
    await user('ines@example.tn', 'Inès', 'Chaabane'),
  ];

  const created = [];
  for (const r of RESTAURANTS) {
    const plan = r.slug === 'dar-el-lablabi' ? premium.id : free.id;
    created.push(await seedRestaurant(prisma, r, owner.id, plan));
  }

  const [lablabi, burger] = created;
  if (!lablabi || !burger) throw new Error('seed failed');
  const lafayette = lablabi.branches[0];
  if (!lafayette) throw new Error('seed failed');

  // Team: manager for the whole restaurant, staff assigned to the Lafayette branch.
  await prisma.restaurantMember.upsert({
    where: { userId_restaurantId: { userId: manager.id, restaurantId: lablabi.id } },
    create: { userId: manager.id, restaurantId: lablabi.id, role: 'MANAGER' },
    update: { role: 'MANAGER', active: true },
  });
  const staffMember = await prisma.restaurantMember.upsert({
    where: { userId_restaurantId: { userId: staff.id, restaurantId: lablabi.id } },
    create: { userId: staff.id, restaurantId: lablabi.id, role: 'STAFF' },
    update: { role: 'STAFF', active: true },
  });
  await prisma.employeeBranch.upsert({
    where: { memberId_branchId: { memberId: staffMember.id, branchId: lafayette.id } },
    create: { memberId: staffMember.id, branchId: lafayette.id },
    update: {},
  });
  // Separate till and kitchen jobs at the same branch (D-070).
  for (const [member, role] of [
    [cashier, 'CASHIER'],
    [cook, 'COOK'],
  ] as const) {
    const m = await prisma.restaurantMember.upsert({
      where: { userId_restaurantId: { userId: member.id, restaurantId: lablabi.id } },
      create: { userId: member.id, restaurantId: lablabi.id, role },
      update: { role, active: true },
    });
    await prisma.employeeBranch.upsert({
      where: { memberId_branchId: { memberId: m.id, branchId: lafayette.id } },
      create: { memberId: m.id, branchId: lafayette.id },
      update: {},
    });
  }

  const promotions = [
    {
      restaurantId: burger.id,
      code: 'BIENVENUE',
      title: '-20% sur votre première commande',
      type: 'PERCENT' as const,
      value: 20,
      maxDiscount: TND(5),
      perCustomerLimit: 1,
    },
    {
      restaurantId: lablabi.id,
      code: 'LABLABI2',
      title: '2 DT offerts dès 10 DT',
      type: 'FIXED' as const,
      value: TND(2),
      minSubtotal: TND(10),
    },
  ];
  for (const promo of promotions) {
    const reset = { ...promo, isActive: true, startsAt: null, endsAt: null };
    await prisma.promotion.upsert({
      where: { restaurantId_code: { restaurantId: promo.restaurantId, code: promo.code } },
      create: reset,
      update: reset,
    });
  }

  // Order history (last 14 days) for analytics, prep-time history and reviews — generated once
  // per restaurant (skipped when the restaurant already has finished orders).
  let seq = 0;
  const now = Date.now();
  const rand = (n: number) => Math.floor(Math.random() * n);
  for (const r of created.slice(0, 5)) {
    const finished = await prisma.order.count({
      where: { restaurantId: r.id, status: { in: ['COMPLETED', 'CANCELLED'] } },
    });
    if (finished > 0) continue;
    for (const b of r.branches) {
      for (let k = 0; k < 18; k++) {
        const customer = customers[rand(customers.length)] ?? customers[0];
        const picks = [...r.products].sort(() => Math.random() - 0.5).slice(0, 1 + rand(3));
        const lines = picks.map((p) => ({ p, q: 1 + rand(2) }));
        const subtotal = lines.reduce((s, l) => s + l.p.price * l.q, 0);
        const created_ = new Date(now - (1 + rand(14)) * 86_400_000 - rand(10) * 3_600_000);
        const prep = b.prep + rand(8);
        const cancelled = k % 11 === 5;
        const t = (min: number) => new Date(created_.getTime() + min * 60_000);
        const order = await prisma.order.create({
          data: {
            number: String((seq++ % 999) + 1).padStart(3, '0'),
            customerId: customer?.id ?? owner.id,
            restaurantId: r.id,
            branchId: b.id,
            status: cancelled ? 'CANCELLED' : 'COMPLETED',
            currency: 'TND',
            subtotal,
            total: subtotal,
            trackingId: createTrackingId(),
            estimatedPrepMinutes: b.prep + 2,
            estimatedReadyAt: t(b.prep + 2),
            createdAt: created_,
            confirmedAt: t(1),
            ...(cancelled
              ? { cancelledAt: t(3), cancelReason: 'Rupture de stock' }
              : { preparingAt: t(2), readyAt: t(1 + prep), completedAt: t(6 + prep) }),
            items: {
              create: lines.map((l) => ({
                productId: l.p.id,
                productName: l.p.name,
                unitPrice: l.p.price,
                quantity: l.q,
                lineTotal: l.p.price * l.q,
              })),
            },
            statusHistory: {
              create: [
                { toStatus: 'PENDING', actorType: 'CUSTOMER', createdAt: created_ },
                {
                  fromStatus: 'PENDING',
                  toStatus: 'CONFIRMED',
                  actorType: 'STAFF',
                  createdAt: t(1),
                },
                ...(cancelled
                  ? [
                      {
                        fromStatus: 'CONFIRMED' as const,
                        toStatus: 'CANCELLED' as const,
                        actorType: 'STAFF' as const,
                        createdAt: t(3),
                      },
                    ]
                  : [
                      {
                        fromStatus: 'CONFIRMED' as const,
                        toStatus: 'PREPARING' as const,
                        actorType: 'STAFF' as const,
                        createdAt: t(2),
                      },
                      {
                        fromStatus: 'PREPARING' as const,
                        toStatus: 'READY' as const,
                        actorType: 'STAFF' as const,
                        createdAt: t(1 + prep),
                      },
                      {
                        fromStatus: 'READY' as const,
                        toStatus: 'COMPLETED' as const,
                        actorType: 'STAFF' as const,
                        createdAt: t(6 + prep),
                      },
                    ]),
              ],
            },
            payments: {
              create: {
                method: 'CASH_ON_PICKUP',
                provider: 'cash',
                status: cancelled ? 'FAILED' : 'PAID',
                amount: subtotal,
                currency: 'TND',
                ...(cancelled ? {} : { paidAt: t(6 + prep) }),
              },
            },
          },
        });
        if (!cancelled && k % 3 === 0 && customer) {
          await prisma.review.create({
            data: {
              orderId: order.id,
              userId: customer.id,
              restaurantId: r.id,
              branchId: b.id,
              rating: 4 + (rand(10) > 2 ? 1 : 0),
              comment: k % 2 === 0 ? 'Rapide et délicieux, je recommande !' : null,
              createdAt: t(60 + prep),
            },
          });
        }
      }
    }
  }
  for (const r of created) {
    const agg = await prisma.review.aggregate({
      where: { restaurantId: r.id },
      _avg: { rating: true },
      _count: true,
    });
    await prisma.restaurant.update({
      where: { id: r.id },
      data: { ratingAvg: agg._avg.rating ?? 0, ratingCount: agg._count },
    });
  }

  // Live orders at Dar El Lablabi Lafayette (the demo kitchen) so the board has something to
  // show. Orders still in progress there — previous demo orders or leftovers of manual tests — are
  // cancelled first (kept for history, never deleted), so every run starts from a clean board.
  const active = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY'] as const;
  const stale = await prisma.order.findMany({
    where: {
      status: { in: [...active] },
      OR: [{ branchId: lafayette.id }, { idempotencyKey: { startsWith: LIVE_KEY } }],
    },
    select: { id: true, status: true, version: true },
  });
  for (const o of stale) {
    await prisma.order.update({
      where: { id: o.id },
      data: {
        status: 'CANCELLED',
        version: o.version + 1,
        cancelledAt: new Date(),
        cancelReason: 'Données de démo actualisées',
        statusHistory: {
          create: { fromStatus: o.status, toStatus: 'CANCELLED', actorType: 'SYSTEM' },
        },
      },
    });
  }

  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Tunis' }).format(new Date());
  const branchRow = await prisma.restaurantBranch.findUniqueOrThrow({
    where: { id: lafayette.id },
  });
  let sequence = branchRow.orderSequenceDay === day ? branchRow.orderSequence : 0;
  const live: { status: (typeof active)[number]; minutesAgo: number }[] = [
    { status: 'PENDING', minutesAgo: 1 },
    { status: 'CONFIRMED', minutesAgo: 4 },
    { status: 'PREPARING', minutesAgo: 9 },
    { status: 'PREPARING', minutesAgo: 16 },
    { status: 'READY', minutesAgo: 20 },
  ];
  for (const [i, o] of live.entries()) {
    const p = lablabi.products[i % lablabi.products.length];
    const customer = customers[i % customers.length];
    if (!p || !customer) continue;
    const at = new Date(now - o.minutesAgo * 60_000);
    const flow = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY'] as const;
    const steps = flow.slice(0, flow.indexOf(o.status) + 1);
    await prisma.order.create({
      data: {
        number: String((sequence++ % 999) + 1).padStart(3, '0'),
        idempotencyKey: `${LIVE_KEY}${String(now)}-${String(i)}`,
        customerId: customer.id,
        restaurantId: lablabi.id,
        branchId: lafayette.id,
        status: o.status,
        version: steps.length - 1,
        currency: 'TND',
        subtotal: p.price * 2,
        total: p.price * 2,
        trackingId: createTrackingId(),
        estimatedPrepMinutes: 12,
        estimatedReadyAt: new Date(at.getTime() + 12 * 60_000),
        createdAt: at,
        ...(steps.length > 1 && { confirmedAt: new Date(at.getTime() + 60_000) }),
        ...(steps.length > 2 && { preparingAt: new Date(at.getTime() + 120_000) }),
        ...(steps.length > 3 && { readyAt: new Date(now - 60_000) }),
        notes: i === 2 ? 'Sans piment pour le deuxième, merci' : null,
        items: {
          create: {
            productId: p.id,
            productName: p.name,
            unitPrice: p.price,
            quantity: 2,
            lineTotal: p.price * 2,
          },
        },
        statusHistory: {
          create: steps.map((s, j) => ({
            fromStatus: j === 0 ? null : steps[j - 1],
            toStatus: s,
            actorType: j === 0 ? 'CUSTOMER' : 'STAFF',
            createdAt: new Date(at.getTime() + j * 60_000),
          })),
        },
        payments: {
          create: {
            method: 'CASH_ON_PICKUP',
            provider: 'cash',
            amount: p.price * 2,
            currency: 'TND',
          },
        },
      },
    });
  }
  await prisma.restaurantBranch.update({
    where: { id: lafayette.id },
    data: { orderSequenceDay: day, orderSequence: sequence },
  });

  console.warn(`Seed complete (${String(stale.length)} orders in progress at the demo kitchen cancelled).
Demo accounts (password "${DEMO_PASSWORD}"):
  admin@pickuply.dev     platform super admin
  owner@pickuply.dev     owner of all demo restaurants
  manager@pickuply.dev   manager, Dar El Lablabi
  staff@pickuply.dev     staff (till + kitchen), Dar El Lablabi — Lafayette
  cashier@pickuply.dev   cashier (till only), Dar El Lablabi — Lafayette
  cook@pickuply.dev      cook (kitchen only), Dar El Lablabi — Lafayette
  customer@pickuply.dev  customer`);
}

/** Marks the live kitchen orders created by this seed (idempotency key prefix). */
const LIVE_KEY = 'seed-live-';

await main()
  .catch((e: unknown) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
