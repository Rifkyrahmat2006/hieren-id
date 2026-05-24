import { useEffect, useState, type ReactNode } from 'react';
import {
    AnimatePresence,
    motion,
    useReducedMotion,
    useScroll,
    useSpring,
    useTransform,
    type Transition,
} from 'framer-motion';
import { Menu, X } from 'lucide-react';

export type NavbarLink = {
    label: string;
    href: string;
};

type NavbarProps = {
    logo?: ReactNode;
    logoHref?: string;
    links?: NavbarLink[];
    loginHref?: string;
    getStartedHref?: string;
    onLoginClick?: () => void;
    onGetStartedClick?: () => void;
};

const defaultLinks: NavbarLink[] = [
    { label: 'Products', href: '#products' },
    { label: 'About Us', href: '#about-us' },
    { label: 'Services', href: '#services' },
    { label: 'Our Team', href: '#our-team' },
    { label: 'Contact', href: '#contact' },
];

function NavItem({
    href,
    children,
    onClick,
    mobile = false,
    active = false,
}: {
    href: string;
    children: ReactNode;
    onClick?: () => void;
    mobile?: boolean;
    active?: boolean;
}) {
    return (
        <a
            href={href}
            onClick={onClick}
            className={[
                'group relative inline-flex items-center rounded-md text-sm font-medium transition-colors duration-200 ease-out',
                'text-neutral-750 hover:text-neutral-950',
                mobile
                    ? 'w-full justify-start px-3 py-3 text-base'
                    : 'px-1 py-2',
            ].join(' ')}
        >
            <span>{children}</span>
            <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-1 -bottom-0.5 h-px overflow-hidden"
            >
                <motion.span
                    className="absolute inset-0 bg-orange-500"
                    initial={{ scaleX: 0 }}
                    animate={active ? { scaleX: 1 } : { scaleX: 0 }}
                    whileHover={{ scaleX: 1 }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    style={{ transformOrigin: 'center center' }}
                />
            </span>
        </a>
    );
}

function ActionButton({
    href,
    label,
    variant,
    onClick,
}: {
    href: string;
    label: string;
    variant: 'outline' | 'primary';
    onClick?: () => void;
}) {
    const isPrimary = variant === 'primary';

    return (
        <a
            href={href}
            onClick={onClick}
            className={[
                'inline-flex h-11 items-center justify-center rounded-full px-5 text-sm font-semibold transition-colors duration-200 ease-out',
                isPrimary
                    ? 'bg-neutral-900 text-white hover:bg-black'
                    : 'border border-neutral-300 bg-white text-neutral-800 hover:border-neutral-400 hover:bg-neutral-50',
            ].join(' ')}
        >
            {label}
        </a>
    );
}

export default function Navbar({
    logo,
    logoHref = '/',
    links = defaultLinks,
    loginHref = '/login',
    getStartedHref = '/register',
    onLoginClick,
    onGetStartedClick,
}: NavbarProps) {
    const [mobileOpen, setMobileOpen] = useState(false);
    const [activeHref, setActiveHref] = useState<string>('');
    const prefersReducedMotion = useReducedMotion();
    const { scrollY } = useScroll();

    const springConfig = prefersReducedMotion
        ? { stiffness: 1000, damping: 100, mass: 1 }
        : { stiffness: 112, damping: 22, mass: 0.9 };
    const smoothScrollY = useSpring(scrollY, springConfig);
    const headerProgressRaw = useTransform(
        scrollY,
        [0, 24, 50, 120],
        [0, 0, 0, 1],
    );
    const headerProgress = prefersReducedMotion
        ? headerProgressRaw
        : useSpring(headerProgressRaw, springConfig);

    const headerWidth = useTransform(headerProgress, [0, 1], ['100%', '100%']);
    const headerTop = useTransform(
        headerProgress,
        [0, 0.45, 1],
        ['0px', '4px', '12px'],
    );
    const headerRadius = useTransform(
        headerProgress,
        [0, 0.5, 1],
        ['0px', '22px', '9999px'],
    );
    const headerShadow = useTransform(
        headerProgress,
        [0, 0.5, 1],
        [
            '0 1px 10px rgba(15, 23, 42, 0.04)',
            '0 10px 24px rgba(15, 23, 42, 0.08)',
            '0 20px 44px rgba(15, 23, 42, 0.16)',
        ],
    );
    const headerScale = useTransform(headerProgress, [0, 1], [1, 0.85]);
    const headerBackgroundColor = useTransform(
        headerProgress,
        [0, 0.45, 1],
        [
            'rgba(255, 255, 255, 1)',
            'rgba(255, 255, 255, 0.75)',
            'rgba(255, 255, 255, 0.45)',
        ],
    );
    const headerBackdropFilter = useTransform(
        headerProgress,
        [0, 0.45, 1],
        [
            'blur(0px) saturate(100%)',
            'blur(10px) saturate(120%)',
            'blur(22px) saturate(160%)',
        ],
    );

    const menuTransition: Transition = prefersReducedMotion
        ? { duration: 0 }
        : { type: 'spring', stiffness: 360, damping: 34, mass: 0.9 };

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setMobileOpen(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    useEffect(() => {
        document.body.style.overflow = mobileOpen ? 'hidden' : '';
        return () => {
            document.body.style.overflow = '';
        };
    }, [mobileOpen]);

    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth >= 768) {
                setMobileOpen(false);
            }
        };

        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
        };
    }, []);

    useEffect(() => {
        const updateActiveHref = () => {
            setActiveHref(window.location.hash || '');
        };

        updateActiveHref();
        window.addEventListener('hashchange', updateActiveHref);

        return () => {
            window.removeEventListener('hashchange', updateActiveHref);
        };
    }, []);

    return (
        <div className="fixed inset-x-0 top-0 z-50 flex justify-center">
            <motion.header
                className="relative w-full overflow-visible border-b border-neutral-200 bg-white px-4 text-neutral-800 sm:px-6 lg:px-8"
                style={{
                    top: headerTop,
                    borderRadius: headerRadius,
                    boxShadow: headerShadow,
                    backgroundColor: headerBackgroundColor,
                    backdropFilter: headerBackdropFilter,
                    WebkitBackdropFilter: headerBackdropFilter,
                    scale: headerScale,
                    transformOrigin: 'center top',
                }}
            >
                <nav className="mx-auto flex h-20 w-full items-center justify-between">
                    <a
                        href={logoHref}
                        className="flex items-center rounded-md focus:outline-none focus-visible:outline-none"
                        aria-label="Homepage"
                    >
                        {logo ? (
                            logo
                        ) : (
                            <img
                                src="/logo-transparent.png"
                                alt=""
                                className="block h-35 w-auto select-none"
                                draggable={false}
                            />
                        )}
                    </a>

                    <div className="hidden items-center gap-8 md:flex">
                        {links.map((link) => (
                            <NavItem
                                key={link.href}
                                href={link.href}
                                active={activeHref === link.href}
                            >
                                {link.label}
                            </NavItem>
                        ))}
                    </div>

                    <div className="hidden items-center gap-3 md:flex">
                        <ActionButton
                            href={loginHref}
                            label="Login"
                            variant="outline"
                            onClick={onLoginClick}
                        />
                        <ActionButton
                            href={getStartedHref}
                            label="Get Started"
                            variant="primary"
                            onClick={onGetStartedClick}
                        />
                    </div>

                    <button
                        type="button"
                        onClick={() => setMobileOpen((value) => !value)}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-neutral-200 text-neutral-800 transition-colors duration-200 hover:bg-neutral-100 md:hidden"
                        aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
                        aria-expanded={mobileOpen}
                        aria-controls="mobile-navigation"
                    >
                        {mobileOpen ? (
                            <X className="h-5 w-5" />
                        ) : (
                            <Menu className="h-5 w-5" />
                        )}
                    </button>
                </nav>

                <AnimatePresence initial={false}>
                    {mobileOpen ? (
                        <motion.div
                            id="mobile-navigation"
                            className="absolute inset-x-0 top-full border-b border-neutral-200 bg-white shadow-[0_16px_30px_rgba(15,23,42,0.08)] md:hidden"
                            variants={{
                                top: { y: -12, opacity: 0, height: 0 },
                                open: { y: 0, opacity: 1, height: 'auto' },
                            }}
                            initial="top"
                            animate="open"
                            exit="top"
                            transition={menuTransition}
                            style={{ willChange: 'transform,height,opacity' }}
                        >
                            <div className="mx-auto w-full px-4 py-4 sm:px-6 lg:px-8">
                                <div className="flex flex-col gap-1">
                                    {links.map((link) => (
                                        <NavItem
                                            key={link.href}
                                            href={link.href}
                                            mobile
                                            active={activeHref === link.href}
                                            onClick={() => setMobileOpen(false)}
                                        >
                                            {link.label}
                                        </NavItem>
                                    ))}
                                </div>

                                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                    <ActionButton
                                        href={loginHref}
                                        label="Login"
                                        variant="outline"
                                        onClick={() => {
                                            setMobileOpen(false);
                                            onLoginClick?.();
                                        }}
                                    />
                                    <ActionButton
                                        href={getStartedHref}
                                        label="Get Started"
                                        variant="primary"
                                        onClick={() => {
                                            setMobileOpen(false);
                                            onGetStartedClick?.();
                                        }}
                                    />
                                </div>
                            </div>
                        </motion.div>
                    ) : null}
                </AnimatePresence>
            </motion.header>
        </div>
    );
}
