// Next.js loads this entry once per page load. Keep raw entries, identifiers,
// element selectors and URLs out of the console, even during local debugging.
if (process.env.NODE_ENV === 'development') {
  void import('web-vitals').then(({ onCLS, onINP, onLCP }) => {
    const report = ({ name, value }: { name: string; value: number }) => {
      console.debug('[web-vitals]', name, value);
    };
    onCLS(report);
    onINP(report);
    onLCP(report);
  });
}
