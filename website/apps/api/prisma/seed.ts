import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { PrismaClient, StoreItemType, ThemeMode, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

interface SeedWord {
  id: string;
  term: string;
  ipa: string;
  partOfSpeech: string;
  meaning: string;
  exampleEn: string;
  exampleVi: string;
  sortOrder: number;
}

interface SeedDeck {
  id: string;
  title: string;
  description: string;
  sortOrder: number;
  words: SeedWord[];
}

interface SeedRoadmap {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  level: string;
  coverImage: string | null;
  isPublished: boolean;
  decks: SeedDeck[];
}

interface SeedData {
  roadmaps: SeedRoadmap[];
  personalFolder: {
    id: string;
    name: string;
    icon: string;
    color: string;
    sortOrder: number;
  };
  personalDeck: SeedDeck;
  storeItems: Array<{
    id: string;
    type: StoreItemType;
    name: string;
    description: string;
    imageUrl: string;
    priceCoins: number;
    isActive: boolean;
  }>;
}

const ADMIN_USER_ID = '00000000-0000-4000-8000-000000000001';

async function main() {
  const seedFilePath = path.resolve(
    __dirname,
    '../../../database/seeds/seed-data.json',
  );
  const raw = fs.readFileSync(seedFilePath, 'utf-8');
  const seedData = JSON.parse(raw) as SeedData;

  const adminEmail = (
    process.env.SEED_ADMIN_EMAIL || 'admin@vocab.local'
  )
    .trim()
    .toLowerCase();
  const adminPassword =
    process.env.SEED_ADMIN_PASSWORD || 'VocabLocalDev#2026';
  const adminName = (
    process.env.SEED_ADMIN_NAME || 'Personal Learner'
  ).trim();

  if (
    process.env.NODE_ENV === 'production' &&
    !process.env.SEED_ADMIN_PASSWORD
  ) {
    console.warn(
      '[seed] WARNING: SEED_ADMIN_PASSWORD is not set in production environment. Set SEED_ADMIN_PASSWORD before deploying.',
    );
  }

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      displayName: adminName,
      role: UserRole.ADMIN,
    },
    create: {
      id: ADMIN_USER_ID,
      email: adminEmail,
      passwordHash,
      displayName: adminName,
      role: UserRole.ADMIN,
      coinBalance: 100,
      ttsVoice: 'Aria',
      ttsSpeed: 1.0,
      theme: ThemeMode.light,
    },
  });

  // 1. Seed system roadmaps, decks, and words (100% unlocked)
  for (const roadmapData of seedData.roadmaps) {
    const roadmap = await prisma.roadmap.upsert({
      where: { slug: roadmapData.slug },
      update: {
        title: roadmapData.title,
        description: roadmapData.description,
        category: roadmapData.category,
        level: roadmapData.level,
        coverImage: roadmapData.coverImage,
        isPublished: roadmapData.isPublished,
      },
      create: {
        id: roadmapData.id,
        slug: roadmapData.slug,
        title: roadmapData.title,
        description: roadmapData.description,
        category: roadmapData.category,
        level: roadmapData.level,
        coverImage: roadmapData.coverImage,
        isPublished: roadmapData.isPublished,
      },
    });

    for (const deckData of roadmapData.decks) {
      const deck = await prisma.deck.upsert({
        where: { id: deckData.id },
        update: {
          roadmapId: roadmap.id,
          title: deckData.title,
          description: deckData.description,
          sortOrder: deckData.sortOrder,
          isSystem: true,
        },
        create: {
          id: deckData.id,
          userId: adminUser.id,
          roadmapId: roadmap.id,
          title: deckData.title,
          description: deckData.description,
          sortOrder: deckData.sortOrder,
          isSystem: true,
        },
      });

      for (const wordData of deckData.words) {
        await prisma.word.upsert({
          where: { id: wordData.id },
          update: {
            deckId: deck.id,
            term: wordData.term,
            ipa: wordData.ipa,
            partOfSpeech: wordData.partOfSpeech,
            meaning: wordData.meaning,
            exampleEn: wordData.exampleEn,
            exampleVi: wordData.exampleVi,
            sortOrder: wordData.sortOrder,
          },
          create: {
            id: wordData.id,
            deckId: deck.id,
            term: wordData.term,
            ipa: wordData.ipa,
            partOfSpeech: wordData.partOfSpeech,
            meaning: wordData.meaning,
            exampleEn: wordData.exampleEn,
            exampleVi: wordData.exampleVi,
            sortOrder: wordData.sortOrder,
          },
        });
      }
    }
  }

  // 2. Seed personal folder & personal deck for admin user
  const folder = await prisma.folder.upsert({
    where: { id: seedData.personalFolder.id },
    update: {
      userId: adminUser.id,
      name: seedData.personalFolder.name,
      icon: seedData.personalFolder.icon,
      color: seedData.personalFolder.color,
      sortOrder: seedData.personalFolder.sortOrder,
    },
    create: {
      id: seedData.personalFolder.id,
      userId: adminUser.id,
      name: seedData.personalFolder.name,
      icon: seedData.personalFolder.icon,
      color: seedData.personalFolder.color,
      sortOrder: seedData.personalFolder.sortOrder,
    },
  });

  const personalDeck = await prisma.deck.upsert({
    where: { id: seedData.personalDeck.id },
    update: {
      userId: adminUser.id,
      folderId: folder.id,
      title: seedData.personalDeck.title,
      description: seedData.personalDeck.description,
      sortOrder: seedData.personalDeck.sortOrder,
      isSystem: false,
    },
    create: {
      id: seedData.personalDeck.id,
      userId: adminUser.id,
      folderId: folder.id,
      title: seedData.personalDeck.title,
      description: seedData.personalDeck.description,
      sortOrder: seedData.personalDeck.sortOrder,
      isSystem: false,
    },
  });

  for (const wordData of seedData.personalDeck.words) {
    await prisma.word.upsert({
      where: { id: wordData.id },
      update: {
        deckId: personalDeck.id,
        term: wordData.term,
        ipa: wordData.ipa,
        partOfSpeech: wordData.partOfSpeech,
        meaning: wordData.meaning,
        exampleEn: wordData.exampleEn,
        exampleVi: wordData.exampleVi,
        sortOrder: wordData.sortOrder,
      },
      create: {
        id: wordData.id,
        deckId: personalDeck.id,
        term: wordData.term,
        ipa: wordData.ipa,
        partOfSpeech: wordData.partOfSpeech,
        meaning: wordData.meaning,
        exampleEn: wordData.exampleEn,
        exampleVi: wordData.exampleVi,
        sortOrder: wordData.sortOrder,
      },
    });
  }

  // 3. Seed store items (AVATAR, WALLPAPER, SPECIAL)
  for (const item of seedData.storeItems) {
    await prisma.storeItem.upsert({
      where: { id: item.id },
      update: {
        type: item.type,
        name: item.name,
        description: item.description,
        imageUrl: item.imageUrl,
        priceCoins: item.priceCoins,
        isActive: item.isActive,
      },
      create: {
        id: item.id,
        type: item.type,
        name: item.name,
        description: item.description,
        imageUrl: item.imageUrl,
        priceCoins: item.priceCoins,
        isActive: item.isActive,
      },
    });
  }

  console.log(
    `[seed] Seed completed successfully: admin=${adminUser.email}, roadmaps=${seedData.roadmaps.length}, storeItems=${seedData.storeItems.length}`,
  );
}

main()
  .catch((error) => {
    console.error('[seed] Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
