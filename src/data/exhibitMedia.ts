export type ExhibitMedia = {
  id: string
  chapter: number
  src: string
  alt: string
  caption: string
  source: string
  rights: string
  reviewStatus: 'unverified' | 'verified'
}

const source = '实践队线下调研拍摄'
const rights = '团队自有实践影像；公开展示前待负责人复核肖像与展示授权'
const media = (id: string, chapter: number, filename: string, caption: string): ExhibitMedia => ({
  id, chapter, src: new URL(`../../assets/exhibit/web/${filename.replace(/\.jpg$/, '.webp')}`, import.meta.url).href, alt: caption, caption, source, rights, reviewStatus: 'unverified',
})

export const exhibitMedia: ExhibitMedia[] = [
  media('wetland-01', 1, '同学们听保护区工作人员讲解盘锦湿地保护概况.jpg', '保护区工作人员讲解盘锦湿地保护概况'),
  media('wetland-02', 1, '同学们听保护区工作人员讲解丹顶鹤野化流程.jpg', '保护区工作人员讲解丹顶鹤野化流程'),
  media('wetland-03', 1, '同学们在保护区了解丹顶鹤人工繁育过程.jpg', '同学们了解丹顶鹤人工繁育过程'),
  media('wetland-04', 1, '实践团队参观丹顶鹤野化基地.jpg', '实践团队参观丹顶鹤野化基地'),
  media('craft-01', 2, '同学们参观苇编作品.jpg', '同学们参观苇编作品'),
  media('craft-02', 2, '同学们参观精美的苇艺草编作品.jpg', '同学们参观精美的苇艺草编作品'),
  media('craft-03', 2, '同学们参观苇艺草编作品.jpg', '同学们参观苇艺草编作品'),
  media('craft-04', 2, '盘锦小亮沟苇艺草编专业合作社9人+带队老师王媂（孙浩然）合影.jpg', '实践团队在盘锦小亮沟苇艺草编专业合作社合影'),
  media('process-01', 3, '同学们看苇编手艺人进行苇编制作.jpg', '同学们观看苇编手艺人进行制作'),
  media('process-02', 3, '同学们同苇编手艺人交流.jpg', '同学们与苇编手艺人交流'),
  media('process-03', 3, '苇编手艺人指导同学们完成苇编扇制作.jpg', '苇编手艺人指导同学完成苇编扇制作'),
  media('process-04', 3, '苇艺传承人唐恒老师辅助同学们完成苇编扇制作.jpg', '唐恒老师辅助同学完成苇编扇制作'),
  media('gallery-01', 4, '同学们参观苇编作品.jpg', '苇编作品展示现场'),
  media('gallery-02', 4, '同学们参观精美的苇艺草编作品.jpg', '精美苇艺草编作品展示'),
  media('gallery-03', 4, '同学们把玩自己制作的苇编扇.jpg', '同学展示自己制作的苇编扇'),
  media('gallery-04', 4, '苇艺传承人唐恒老师为同学制作的苇编扇题字.jpg', '唐恒老师为苇编扇题字'),
  media('people-01', 5, '同学们同苇编手艺人交流.jpg', '同学们与苇编手艺人交流'),
  media('people-02', 5, '盘锦小亮沟苇艺草编专业合作社9人+带队老师王媂（孙浩然）同苇编工艺非遗传承人唐恒合影.jpg', '实践团队与苇编工艺非遗传承人唐恒合影'),
  media('people-03', 5, '盘锦小亮沟苇艺草编专业合作社9人+带队老师王媂（孙浩然）同苇编工艺非遗传承人唐恒合影2.jpg', '实践团队与唐恒老师交流留影'),
  media('people-04', 5, '苇艺传承人唐恒老师辅助同学们完成苇编扇制作.jpg', '唐恒老师辅助同学完成苇编体验'),
  media('new-01', 6, '同学们体验非遗苇编.jpg', '同学们体验非遗苇编'),
  media('new-02', 6, '同学们把玩自己制作的苇编扇.jpg', '同学们展示自己制作的苇编扇'),
]

export const chapterMedia = (chapter: number) => exhibitMedia.filter((item) => item.chapter === chapter)
