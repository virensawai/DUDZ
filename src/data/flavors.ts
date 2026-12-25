export type FlavorId = 'ginger' | 'malt' | 'chocolate'

export type CanViewAngle = 'front' | 'story' | 'nutrition'

export interface NutritionRow {
  label: string
  value: string
}

export interface FlavorSpec {
  id: FlavorId
  index: string
  name: string
  shortName: string
  /** Exact user-supplied campaign copy */
  copyLine: string
  /** Exact label details from the 2048x1024 wrap PNG (verbatim as requested) */
  wrapLabelHeading: string
  servingSize: string
  calories: string
  nutrition: NutritionRow[]
  ingredients: string
  originNote: string
  barcode: string
  wrapUrl: string
  canImageUrl: string
  canFactsImageUrl?: string
  /** Swatch & 3D reactive light colors matched to each wrap PNG */
  swatchColor: string
  lightPrimary: string
  lightSecondary: string
  bubbleColor: string
}

export const FLAVORS: FlavorSpec[] = [
  {
    id: 'ginger',
    index: '01',
    name: 'Ginger Beer',
    shortName: 'Ginger',
    copyLine: 'Sharp ginger kick. Zero alcohol.',
    wrapLabelHeading: 'Non-Alcoholic Beer',
    servingSize: '1 can (250 ml)',
    calories: '45',
    nutrition: [
      { label: 'Calories', value: '45' },
      { label: 'Total Fat', value: '0g' },
      { label: 'Sodium', value: '15mg' },
      { label: 'Total Carb', value: '11g' },
      { label: 'Total Sugars', value: '10g' },
      { label: 'Protein', value: '0g' },
    ],
    ingredients:
      'Carbonated water, natural ginger extract, cane sugar, citric acid, natural flavors, ascorbic acid.',
    originNote: 'Produced by DUDZ Beverage Co. · Product of USA',
    barcode: '8 29444 40783 8',
    wrapUrl: '/flavours/GINGER.webp',
    canImageUrl: '/flavours/ginger-can.webp',
    swatchColor: '#ff6e0a',
    lightPrimary: '#ff8e36',
    lightSecondary: '#c4ff2a',
    bubbleColor: '#ffd4a3',
  },
  {
    id: 'malt',
    index: '02',
    name: 'Original Malt',
    shortName: 'Malt',
    copyLine: 'Proper malt taste. Clear head.',
    wrapLabelHeading: 'Malt / Original · Non-Alcoholic Beer',
    servingSize: '1 can (250 ml)',
    calories: '45',
    nutrition: [
      { label: 'Calories', value: '45' },
      { label: 'Total Fat', value: '0g' },
      { label: 'Sodium', value: '15mg' },
      { label: 'Total Carbohydrate', value: '10g' },
      { label: 'Total Sugars', value: '4g' },
      { label: 'Protein', value: '1g' },
    ],
    ingredients:
      'Carbonated water, barley malt, hops, natural flavors, citric acid.',
    originNote: 'Slim can / 250 ml · Please recycle',
    barcode: '8 89351 00811 3',
    wrapUrl: '/flavours/MALT.webp',
    canImageUrl: '/flavours/malt-can.webp',
    swatchColor: '#23c7e8',
    lightPrimary: '#36d6f5',
    lightSecondary: '#ffaa4a',
    bubbleColor: '#c7f2fb',
  },
  {
    id: 'chocolate',
    index: '03',
    name: 'Chocolate',
    shortName: 'Chocolate',
    copyLine: 'Dark, rich, a little unexpected.',
    wrapLabelHeading: 'Non-Alcoholic Beer',
    servingSize: '1 can (250 ml)',
    calories: '190',
    nutrition: [
      { label: 'Calories', value: '190' },
      { label: 'Fat', value: '0g' },
      { label: 'Sodium', value: '70mg' },
      { label: 'Carbs', value: '—' },
      { label: 'Protein, etc.', value: '—' },
    ],
    ingredients:
      'Water, barley malt, roasted cocoa, hops, yeast, natural chocolate flavor.',
    originNote: 'Please recycle · ALU',
    barcode: '8 25105 900045',
    wrapUrl: '/flavours/CHOCOLATE.webp',
    canImageUrl: '/flavours/chocolate-can.webp',
    canFactsImageUrl: '/flavours/chocolate-can-facts.webp',
    swatchColor: '#e2bd74',
    lightPrimary: '#f1cf88',
    lightSecondary: '#d18e62',
    bubbleColor: '#f4dfba',
  },
]

export const FLAVOR_MAP: Record<FlavorId, FlavorSpec> = {
  ginger: FLAVORS[0],
  malt: FLAVORS[1],
  chocolate: FLAVORS[2],
}

export const VIEW_ANGLES: Record<CanViewAngle, { label: string; angle: number }> = {
  front: { label: 'Front', angle: 0 },
  story: { label: 'Story', angle: 1.84 },
  nutrition: { label: 'Facts', angle: -1.84 },
}
