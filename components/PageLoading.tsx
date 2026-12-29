import React, { useEffect, useState } from 'react';

/* Shown while a page's own file is still on its way. On a good connection it
   never appears; on a slow phone it takes the place of an empty screen. */
const WAIT_MS = 400;

const PageLoading: React.FC = () => {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setShow(true), WAIT_MS);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div data-page-loading role="status" className="flex min-h-[70vh] flex-col items-center justify-center gap-5">
      {show && (
        <>
          <span className="flex h-16 w-16 items-center justify-center rounded-full neu-raised-sm" aria-hidden="true">
            <span className="h-9 w-9 rounded-full border-[3px] border-slate-300 border-t-amber-500 animate-spin" />
          </span>
          <span className="text-sm font-medium text-slate-500">Opening the page</span>
        </>
      )}
    </div>
  );
};

export default PageLoading;
