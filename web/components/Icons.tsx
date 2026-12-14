const P: Record<string, string> = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm9 16-4-4',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z',
  bag: 'M6 8h12l1 12H5L6 8Zm3 0V7a3 3 0 0 1 6 0v1',
  orders: 'M7 3h10v18l-2-1.5L13 21l-2-1.5L9 21l-2-1.5V3Zm3 5h4m-4 4h4',
  left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', arrow: 'M5 12h14m-6-6 6 6-6 6',
  truck: 'M3 6h11v10H3V6Zm11 4h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  tag: 'M4 4h8l8 8-8 8-8-8V4Zm4 4h.01', cash: 'M3 7h18v10H3V7Zm9 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z', chat: 'M4 5h16v11H9l-5 4V5Z', pin: 'M12 21s-6-5.4-6-10a6 6 0 0 1 12 0c0 4.6-6 10-6 10Zm0-8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  run: 'M13 4a1.5 1.5 0 1 0 0 .01M9 20l3-5 3 2v4M7 12l3-3 4 1 2 3 3 1M10 9l-1 4-3 2',
  gym: 'M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12', tennis: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM5 6c4 2 4 10 0 12M19 6c-4 2-4 10 0 12',
  shirt: 'M8 4 4 7l2 3 2-1v11h8V9l2 1 2-3-4-3a4 4 0 0 1-8 0Z',
  yoga: 'M12 5a1.5 1.5 0 1 0 0 .01M12 8v5m0 0-5 6m5-6 5 6M6 11h12', leaf: 'M5 19c0-8 5-14 14-14 0 9-6 14-14 14Zm0 0 7-7',
};
export function Icon({ n, size = 20 }: { n: keyof typeof P | string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={P[n] ?? P.leaf} /></svg>;
}
