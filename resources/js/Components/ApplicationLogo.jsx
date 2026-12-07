import logo from '../assets/logo.png';
import logoMark from '../assets/logo-mark.png';

export default function ApplicationLogo({ compact = false, alt = 'Logo PT. Medical Solution Indonesia', ...props }) {
    return (
        <img
            {...props}
            src={compact ? logoMark : logo}
            alt={alt}
        />
    );
}
