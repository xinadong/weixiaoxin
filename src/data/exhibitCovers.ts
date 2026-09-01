export type ExhibitCover = {
  chapter: number
  src: string
  alt: string
  title: string
  author: string
  sourceUrl: string
  license: string
  note: string
}

const cover = (
  chapter: number,
  filename: string,
  alt: string,
  title: string,
  author: string,
  sourceUrl: string,
  license: string,
): ExhibitCover => ({
  chapter,
  src: new URL(`../../assets/exhibit/covers/web/${filename}.webp`, import.meta.url).href,
  alt,
  title,
  author,
  sourceUrl,
  license,
  note: '封面意象摄影，非盘锦现场实拍；故事详情页另附实践队调研影像。',
})

export const exhibitCovers: ExhibitCover[] = [
  cover(1, '01-wetland-reeds', '水岸边的芦苇与倒影', 'Tranquil Wetlands with Lush Green Reeds', 'Natalia Sevruk', 'https://www.pexels.com/photo/tranquil-wetlands-with-lush-green-reeds-37435513/', 'Pexels License'),
  cover(2, '04-woven-baskets', '竹编器物与匠人双手', 'People working with woven bamboo baskets', 'Wenzy Wong', 'https://unsplash.com/photos/people-working-with-woven-bamboo-baskets-DcFYhIgDrlw', 'Unsplash License'),
  cover(3, '02-craft-hands', '编织篮筐的手部特写', 'Detailed image of hands weaving a basket', 'Estrella Josento', 'https://www.pexels.com/photo/close-up-of-hands-crafting-woven-basket-outdoors-29812821/', 'Pexels License'),
  cover(4, '05-woven-still-life', '藤编器物与干花静物', 'Hands holding brown woven basket with dried flowers', 'Micheile Henderson', 'https://www.pexels.com/photo/hands-holding-brown-woven-basket-with-dried-flowers-9350686/', 'Pexels License'),
  cover(5, '03-artisan-wicker', '户外编织器物的匠人双手', 'A person weaving a wicker basket in a sunlit outdoor setting', 'Anastasiia Grigorev', 'https://unsplash.com/photos/person-weaving-wicker-basket-outdoors-rc3_BU_eghc', 'Unsplash License'),
  cover(6, '06-reed-reflection', '水面与芦苇形成的黑白倒影', 'Monochrome Reflection of Reeds in Water', 'Peter Dyllong', 'https://www.pexels.com/photo/monochrome-reflection-of-reeds-in-water-37496949/', 'Pexels License'),
]

export const chapterCover = (chapter: number) => exhibitCovers.find((item) => item.chapter === chapter)
