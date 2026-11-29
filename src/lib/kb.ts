export type KbCategoryKey = 'project' | 'usage' | 'mechanics';

export interface KbCategoryMeta {
  key: KbCategoryKey;
  title: string;
  description: string;
  order: number;
}

export const KB_CATEGORIES: KbCategoryMeta[] = [
  {
    key: 'project',
    title: 'О проекте и установка',
    description: 'Основы, безопасность и обновление приложения',
    order: 1,
  },
  {
    key: 'usage',
    title: 'Работа с приложением',
    description: 'Быстрый старт, промокоды и бэкапы базы',
    order: 2,
  },
  {
    key: 'mechanics',
    title: 'Механики и FAQ',
    description: 'Расчёт гарантов, уведомления и ответы на вопросы',
    order: 3,
  },
];

export const KB_CATEGORY_MAP: Record<KbCategoryKey, KbCategoryMeta> = {
  project: KB_CATEGORIES[0],
  usage: KB_CATEGORIES[1],
  mechanics: KB_CATEGORIES[2],
};
