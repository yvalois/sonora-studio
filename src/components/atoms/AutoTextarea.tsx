import { useLayoutEffect, useRef } from "react";

const AutoTextarea = ({
    value,
    placeholder,
    onChange,
  }: {
    value: string;
    placeholder: string;
    onChange: (val: string) => void;
  }) => {
    const ref = useRef<HTMLTextAreaElement>(null);

    // Ajusta altura dinámicamente con cada cambio de valor externo
    useLayoutEffect(() => {
      const el = ref.current;
      if (el) {
        el.style.height = 'auto'; // reset
        el.style.height = `${el.scrollHeight}px`; // ajusta
      }
    }, [value]);

    const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      onChange(e.target.value); // solo notificamos al padre
    };

    return (
      <textarea
        ref={ref}
        value={value} // estado 100% controlado por el padre
        onChange={handleInput}
        placeholder={placeholder}
        rows={1}
        className="w-full resize-none overflow-auto max-h-[110px] min-[1200px]:max-h-[80px] min-[1600px]:max-h-[250px] text-sm sm:text-base text-gray-800 placeholder-gray-400 bg-transparent border-none focus:outline-none focus:ring-0"
      />
    );
  };

  export default AutoTextarea;