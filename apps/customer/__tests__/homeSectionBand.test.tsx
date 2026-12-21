import { render } from '@testing-library/react-native';
import { parseHomeSections } from '../src/screens/home/content/sectionConfig';
import { HomeSectionBand } from '../src/screens/home/sections/HomeSectionBand';
import { SectionTitle } from '../src/screens/home/components/SectionTitle';

const row = (extra: object) => ({ key: 'trending', title: null, subtitle: null, enabled: true, sortIndex: 0, bgColor: '#FBE0C2', ...extra });

it('reads band settings only when the band is on, dropping unknown themes and bad colours', () => {
  expect(parseHomeSections([row({ band: true, bandTheme: 'vRoots', textColor: '#7A2E10' })])[0]).toMatchObject({ band: true, bandTheme: 'vRoots', textColor: '#7A2E10' });
  expect(parseHomeSections([row({ band: true, bandTheme: 'neon', textColor: 'red' })])[0]).toMatchObject({ band: true, bandTheme: null, textColor: null });
  expect(parseHomeSections([row({ band: false, bandTheme: 'vRoots' })])[0]).not.toHaveProperty('band');
});

it('draws the heading once on the band and hides the section title inside it', async () => {
  const view = await render(<HomeSectionBand theme={null} backgroundColor="#CBE6F2" textColor="#0B3D5C" title="Popular This Week" subtitle="Loved near you">
    <SectionTitle subtitle="Loved near you">Popular This Week</SectionTitle>
  </HomeSectionBand>);
  expect(view.getAllByText('Popular This Week')).toHaveLength(1);
  expect(view.getByText('Popular This Week').props.style).toEqual(expect.arrayContaining([expect.objectContaining({ color: '#0B3D5C' })]));
  const { processColor } = jest.requireActual('react-native');
  expect(view.getByTestId('home-section-band').props.colors).toEqual([processColor('#CBE6F2'), processColor('#CBE6F2')]);
});
