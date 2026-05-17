import { useEffect } from 'react';

/**
 * Detects input mode (keyboard vs mouse) and adds corresponding
 * CSS class to document.body for styling focus outlines.
 */
const useInputMode = () => {
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Tab'].includes(e.key)) {
                document.body.classList.add('keyboard-mode');
                document.body.classList.remove('mouse-mode');
            }
        };

        const handleMouseMove = () => {
            document.body.classList.add('mouse-mode');
            document.body.classList.remove('keyboard-mode');
        };

        document.addEventListener('keydown', handleKeyDown);
        document.addEventListener('mousemove', handleMouseMove);

        document.body.classList.add('mouse-mode');

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('mousemove', handleMouseMove);
            document.body.classList.remove('keyboard-mode', 'mouse-mode');
        };
    }, []);
};

export default useInputMode;
