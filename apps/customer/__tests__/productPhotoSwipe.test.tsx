import { act, render, screen } from '@testing-library/react-native';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { useSharedValue } from 'react-native-reanimated';
import { NotchedProductGallery } from '../src/screens/home/products/image-area/NotchedProductGallery';

jest.mock('expo-image', () => {
  const { View } = jest.requireActual('react-native');
  return { Image: Object.assign(() => <View />, { prefetch: jest.fn(), clearMemoryCache: jest.fn() }) };
});

function Gallery({ images }: { images: string[] }) {
  const buttonWidth = useSharedValue(30);
  return <NotchedProductGallery images={images} width={100} height={130} diameter={30} buttonWidth={buttonWidth} notched={false} />;
}
const PHOTOS = ['https://img.test/a.webp', 'https://img.test/b.webp', 'https://img.test/c.webp'];
const swipe = (translationX: number) => act(() => fireGestureHandler(getByGestureTestId('product-photo-pan'), [
  { state: State.BEGAN, translationX: 0 }, { state: State.ACTIVE, translationX }, { state: State.END, translationX, velocityX: 0 },
]));

it('slides to the next and previous photo, and stops at the ends', async () => {
  await render(<Gallery images={PHOTOS} />);
  const label = () => screen.getByLabelText(/Photo \d of 3/).props.accessibilityLabel;
  expect(label()).toBe('Photo 1 of 3');
  await swipe(60);                // nothing before the first photo
  expect(label()).toBe('Photo 1 of 3');
  await swipe(-60);
  await swipe(-60);
  expect(label()).toBe('Photo 3 of 3');
  await swipe(-60);               // nothing after the last
  expect(label()).toBe('Photo 3 of 3');
  await swipe(10);                // a short drag snaps back
  expect(label()).toBe('Photo 3 of 3');
  await swipe(60);
  expect(label()).toBe('Photo 2 of 3');
});
