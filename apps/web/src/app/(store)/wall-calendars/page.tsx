import { permanentRedirect } from 'next/navigation';

/** EVERFOLD launches with desk calendars only; old wall-calendar links land on the desk range. */
export default function Page() {
  permanentRedirect('/products');
}
