export type Location = {
  latitude: number;
  longitude: number;
};

export const CITIES = ['Paris', 'Cologne', 'Brussels', 'Amsterdam', 'Hamburg', 'Dusseldorf'] as const;
export type CityName = typeof CITIES[number];
