import React, { useRef } from 'react';
import { useDispatch } from 'react-redux';
import { setCurrentScreen } from '../redux/userSettings';
import { Container, Row, Col, Card, Button, Badge } from 'react-bootstrap';
import { ReactComponent as ViewerIcon } from '../images/viewer-icon.svg';
import { ReactComponent as DiffIcon } from '../images/diff-icon.svg';
import { ReactComponent as ModelIcon } from '../images/model-icon.svg';
import { ReactComponent as UrlIcon } from '../images/url-icon.svg';
import { ReactComponent as DashboardIcon } from '../images/dashboard-icon.svg';
import { ReactComponent as FormatIcon } from '../images/format-icon.svg';
import { ReactComponent as AnalyzeIcon } from '../images/analyze-icon.svg';
import { ReactComponent as ValidatorIcon } from '../images/validator-icon.svg';
import { ReactComponent as DataBridgeIcon } from '../images/data-bridge-icon.svg';
import { ReactComponent as SheetGeneratorIcon } from '../images/sheet-generator-icon.svg';
import ParticleNetwork from '../Components/ParticleNetwork';
import PackageJson from '../../package.json';
import '../Styles/Home.css';

function FeatureCardItem({ feat, dispatch }) {
	const cardRef = useRef(null);

	const handleMouseMove = (e) => {
		if (!cardRef.current) return;
		requestAnimationFrame(() => {
			if (!cardRef.current) return;
			const rect = cardRef.current.getBoundingClientRect();
			const x = e.clientX - rect.left;
			const y = e.clientY - rect.top;
			cardRef.current.style.setProperty('--mouse-x', `${x}px`);
			cardRef.current.style.setProperty('--mouse-y', `${y}px`);
		});
	};

	return (
		<Card
			ref={cardRef}
			onMouseMove={handleMouseMove}
			className="feature-card text-light text-center p-4 w-100 h-100"
			style={{
				'--card-color': feat.color,
				'--card-color-glow': `${feat.color}40`
			}}
		>
			{feat.experimental_feature && (
				<div className="corner-ribbon">BETA</div>
			)}
			<Card.Body className="d-flex flex-column">
				<div
					className="icon-wrapper mx-auto d-flex align-items-center justify-content-center"
					style={{
						color: feat.color,
						filter: `drop-shadow(0 0 12px ${feat.color}40)`
					}}
				>
					<div>{feat.icon}</div>
				</div>
				<Card.Title className="fw-bolder mb-4 fs-4 text-uppercase feature-card-title">
					{feat.title}
				</Card.Title>
				<Card.Text className="mb-4 lh-lg flex-grow-1 feature-card-desc">
					{feat.desc}
				</Card.Text>
				<Button
					className="mt-auto feature-btn py-2 fw-bold w-100"
					href={`#${feat.path}`}
					onClick={() => dispatch(setCurrentScreen(feat.path))}
				>
					[ LAUNCH ]
				</Button>
			</Card.Body>
		</Card>
	);
}

function Home({ onMenuClick }) {
	const dispatch = useDispatch();
	const featuresRef = useRef(null);

	const features = [
		{
			id: 'viewer',
			title: 'JSON Editor',
			desc: 'Interactive JSON viewer and editor with syntax highlighting, auto-formatting, and multiple rich dark themes.',
			icon: <ViewerIcon width="48" height="48" />,
			path: '/viewer',
			color: '#38bdf8',
			experimental_feature: false
		},
		{
			id: 'diff',
			title: 'JSON Diff',
			desc: 'Advanced side-by-side comparison tool for payloads to instantly spot additions, deletions, and modifications.',
			icon: <DiffIcon width="48" height="48" />,
			path: '/jsonDiff',
			color: '#34d399',
			experimental_feature: false
		},
		{
			id: 'dashboard',
			title: 'Data Dashboard',
			desc: 'Process massive CSV and Excel files entirely in the browser. Features dynamic background filtering and fast exports.',
			icon: <DashboardIcon width="48" height="48" />,
			path: '/dashboard',
			color: '#fbbf24',
			experimental_feature: false
		},
		{
			id: 'format',
			title: 'Code Formatter',
			desc: 'Universal code formatter powered by Prettier & Monaco. Auto-detects language and supports over 20 syntax types.',
			icon: <FormatIcon width="48" height="48" />,
			path: '/format',
			color: '#a78bfa',
			experimental_feature: false
		},
		{
			id: 'JSONAnalyser',
			title: 'JSON Analyser',
			desc: 'Visually build data pipelines using a no-code block interface to dynamically map, filter, reduce, and manipulate JSON payloads.',
			icon: <AnalyzeIcon width="48" height="48" />,
			path: '/json-analyser',
			color: '#f97316',
			experimental_feature: false
		},
		{
			id: 'JSONModelGenerator',
			title: 'JSON Model Generator',
			desc: 'Generate data models, schemas, interfaces, or classes instantly from your JSON payloads.',
			icon: <ModelIcon width="48" height="48" />,
			path: '/json-model-generator',
			color: '#ef4444',
			experimental_feature: false
		},
		{
			id: 'jsonValidator',
			title: 'JSON Validator',
			desc: 'Detects syntax errors in real-time and auto-fixes basic JSON mistakes like missing quotes or trailing commas.',
			icon: <ValidatorIcon width="48" height="48" />,
			path: '/json-validator',
			color: '#60a5fa',
			experimental_feature: false
		},
		{
			id: 'URLManipulator',
			title: 'URL Manipulator',
			desc: 'Manipulate, test, and generate URLs with ease. Export your configured requests to various programming languages.',
			icon: <UrlIcon width="48" height="48" />,
			path: '/url-manipulator',
			color: '#ec4899',
			experimental_feature: false
		},
		{
			id: 'dataBridge',
			title: 'DATA Bridge',
			desc: 'Establish secure P2P tunnels across local or public networks. Chat and beam files directly between multiple devices with zero server calls.',
			icon: <DataBridgeIcon width="48" height="48" />,
			path: '/data-bridge',
			color: '#14b8a6',
			experimental_feature: true
		},
		{
			id: 'sheetGenerator',
			title: 'Sheet Generator',
			desc: 'Generate Excel sheets from your data with customizable templates and formatting options.',
			icon: <SheetGeneratorIcon width="48" height="48" />,
			path: '/sheet-generator',
			color: '#63b814',
			experimental_feature: true
		}
	];

	return (
		<div className="landing-page-wrapper min-vh-100">
			<ParticleNetwork />

			{/* Hero Section */}
			<div className="min-vh-100 d-flex flex-column justify-content-center align-items-center pt-5">
				<Container>
					<Row className="text-center">
						<Col>
							<Badge
								bg="transparent"
								className="hero-badge mb-4 px-4 py-2 fs-6 fade-in-up delay-1"
							>
								<span className="hero-badge-text">
									SYS.INIT // v{PackageJson.version}
								</span>
							</Badge>

							{/* Wrapped in a div to prevent WebKit background-clip opacity bug */}
							<div className="fade-in-up delay-2">
								<h1 className="hero-title mb-4">Self Tools</h1>
							</div>

							<p className="lead col-lg-7 mx-auto mb-4 fs-5 lh-lg fade-in-up delay-3 hero-desc">
								A blazing-fast client-side toolkit for modern
								developers. Analyze payloads, format code, and
								manipulate massive datasets completely locally.
							</p>

							<div
								className="d-flex flex-wrap justify-content-center gap-3 mb-4 fade-in-up delay-3 font-monospace small"
								style={{ color: '#38bdf8', opacity: 0.9 }}
							>
								<span>[ 🔒 ZERO SERVER CALLS ]</span>
								<span>[ 🚀 CONSTANTLY EXPANDING ]</span>
							</div>

							<div className="scroll-indicator mt-4 opacity-100 fade-in-up delay-4">
								<div className="fs-4 text-uppercase mb-2 scroll-text">
									SCROLL_TO_ACCESS
								</div>
								<div
									className="fs-3 scroll-arrow"
									onClick={() =>
										featuresRef.current?.scrollIntoView({
											behavior: 'smooth'
										})
									}
									style={{ cursor: 'pointer' }}
								>
									↓
								</div>
							</div>
						</Col>
					</Row>
				</Container>
			</div>

			{/* Features Section */}
			<div className="py-5" ref={featuresRef}>
				<Container>
					<Row className="g-4 justify-content-center pb-5">
						{features.map((feat, index) => (
							<Col
								xs={12}
								md={6}
								lg={3}
								className="d-flex fade-in-up"
								style={{
									animationDelay: `${400 + index * 150}ms`
								}}
								key={feat.id}
							>
								<FeatureCardItem
									feat={feat}
									dispatch={dispatch}
								/>
							</Col>
						))}
					</Row>
				</Container>
			</div>
		</div>
	);
}

export default Home;
