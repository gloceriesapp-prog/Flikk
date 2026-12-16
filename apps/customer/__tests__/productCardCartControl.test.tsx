import { fireEvent, render } from '@testing-library/react-native';
import { ProductCardCartControl } from '../src/screens/home/products/ProductCardCartControl';
jest.mock('../src/components/AppIcon', () => ({ AppIcon: () => null }));

it('switches between plus and quantity controls without bubbling to the product card', async () => {
  const onAdd = jest.fn(), onIncrement = jest.fn(), onDecrement = jest.fn();
  const props = { name: 'Milk', compact: false, chooseOptions: false, onAdd, onIncrement, onDecrement };
  const view = await render(<ProductCardCartControl {...props} quantity={0} />);
  const stopPropagation = jest.fn();
  await fireEvent.press(view.getByRole('button', { name: 'Add Milk to cart' }), { stopPropagation });
  expect(onAdd).toHaveBeenCalledTimes(1);
  await view.rerender(<ProductCardCartControl {...props} quantity={1} />);
  expect(view.getByText('1')).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: 'Increase quantity of Milk' }), { stopPropagation });
  await fireEvent.press(view.getByRole('button', { name: 'Decrease quantity of Milk' }), { stopPropagation });
  expect(onIncrement).toHaveBeenCalledTimes(1);
  expect(onDecrement).toHaveBeenCalledTimes(1);
  expect(stopPropagation).toHaveBeenCalledTimes(3);
  await view.rerender(<ProductCardCartControl {...props} quantity={0} />);
  expect(view.queryByText('1')).toBeNull();
  expect(view.getByRole('button', { name: 'Add Milk to cart' })).toBeTruthy();
});
it('continues to open selection for products with choices instead of editing a default pack', async () => {
  const onAdd = jest.fn();
  const view = await render(<ProductCardCartControl name="Milk" compact={false} quantity={2} chooseOptions onAdd={onAdd} onIncrement={jest.fn()} onDecrement={jest.fn()} />);
  expect(view.queryByRole('button', { name: 'Increase quantity of Milk' })).toBeNull();
  await fireEvent.press(view.getByRole('button', { name: 'Add Milk to cart' }), { stopPropagation: jest.fn() });
  expect(onAdd).toHaveBeenCalledTimes(1);
});

it.each([1, 5])('keeps quantity %s centered without Android font padding', async quantity => {
  const view = await render(<ProductCardCartControl name="Milk" compact={false} quantity={quantity} chooseOptions={false}
    onAdd={jest.fn()} onIncrement={jest.fn()} onDecrement={jest.fn()} />);
  expect(view.getByText(String(quantity))).toHaveStyle({ includeFontPadding: false, lineHeight: 18 });
  await fireEvent(view.getByRole('button', { name: 'Increase quantity of Milk' }), 'pressIn');
  await fireEvent(view.getByRole('button', { name: 'Increase quantity of Milk' }), 'pressOut');
});

it.each([0, 2])('keeps ADD visible and disabled for sold-out stock with quantity %s', async quantity => {
 const onAdd=jest.fn(),onIncrement=jest.fn(),onDecrement=jest.fn();
 const props={name:'Milk',quantity,chooseOptions:false,compact:false,onAdd,onIncrement,onDecrement};
 const view=await render(<ProductCardCartControl {...props} disabled />);
 const add=view.getByRole('button',{name:'Add Milk to cart'});
 expect(add).toBeDisabled();expect(view.getByText('ADD')).toBeTruthy();
 expect(view.queryByRole('button',{name:'Increase quantity of Milk'})).toBeNull();
 await fireEvent.press(add,{stopPropagation:jest.fn()});
 expect(onAdd).not.toHaveBeenCalled();expect(onIncrement).not.toHaveBeenCalled();expect(onDecrement).not.toHaveBeenCalled();
 await view.rerender(<ProductCardCartControl {...props} quantity={0} disabled={false} />);
 await fireEvent.press(view.getByRole('button',{name:'Add Milk to cart'}),{stopPropagation:jest.fn()});
 expect(onAdd).toHaveBeenCalledTimes(1);
});

it('uses the same guarded add flow for the cart preview plus button', async () => {
 const onAdd=jest.fn();
 const props={name:'Milk',compact:false,quantity:0,chooseOptions:false,iconOnly:true,onAdd,onIncrement:jest.fn(),onDecrement:jest.fn()};
 const view=await render(<ProductCardCartControl {...props}/>);
 expect(view.queryByText('ADD')).toBeNull();
 await fireEvent.press(view.getByRole('button',{name:'Add Milk to cart'}),{stopPropagation:jest.fn()});expect(onAdd).toHaveBeenCalledTimes(1);
 await view.rerender(<ProductCardCartControl {...props} disabled/>);
 await fireEvent.press(view.getByRole('button',{name:'Add Milk to cart'}),{stopPropagation:jest.fn()});expect(onAdd).toHaveBeenCalledTimes(1);
});

it('switches the outlined cart plus to white quantity text on its filled selected state', async () => {
 const view=await render(<ProductCardCartControl name="Milk" compact={false} quantity={1} chooseOptions={false} iconOnly onAdd={jest.fn()} onIncrement={jest.fn()} onDecrement={jest.fn()}/>);
 expect(view.getByText('1')).toHaveStyle({color:'#FFFFFF'});
 expect(view.getByRole('button',{name:'Increase quantity of Milk'})).toBeTruthy();
 expect(view.getByRole('button',{name:'Decrease quantity of Milk'})).toBeTruthy();
});

it('uses the outlined ADD treatment for category cards while retaining the guarded cart action', async () => {
 const onAdd = jest.fn();
 const view = await render(<ProductCardCartControl name="Milk" compact outlined quantity={0} chooseOptions={false} onAdd={onAdd} onIncrement={jest.fn()} onDecrement={jest.fn()} />);
 expect(view.getByText('ADD')).toHaveStyle({ color: '#F81947' });
 await fireEvent.press(view.getByRole('button', { name: 'Add Milk to cart' }), { stopPropagation: jest.fn() });
 expect(onAdd).toHaveBeenCalledTimes(1);
 await view.rerender(<ProductCardCartControl name="Milk" compact outlined disabled quantity={0} chooseOptions={false} onAdd={onAdd} onIncrement={jest.fn()} onDecrement={jest.fn()} />);
 expect(view.getByRole('button', { name: 'Add Milk to cart' })).toBeDisabled();
});
